import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export type DurableQueueEntry<T> = {
  id: string;
  userId: string;
  payload: T;
  attempts: number;
  nextAttemptAt: number;
  lastError: string | null;
};

/** A small disk-backed FIFO outbox. Entries are only removed after the receiver confirms success. */
export class DurableIngestQueue<T> {
  private readonly filePath: string;
  private entries: DurableQueueEntry<T>[] = [];
  private loaded = false;
  private mutation = Promise.resolve();

  constructor(directory: string, filename = "ingest-queue.json") {
    this.filePath = path.join(directory, filename);
  }

  private async serialize<R>(operation: () => Promise<R>): Promise<R> {
    const previous = this.mutation;
    let release!: () => void;
    this.mutation = new Promise<void>((resolve) => { release = resolve; });
    await previous;
    try { return await operation(); } finally { release(); }
  }

  private async load() {
    if (this.loaded) return;
    await mkdir(path.dirname(this.filePath), { recursive: true });
    try {
      const parsed = JSON.parse(await readFile(this.filePath, "utf8")) as unknown;
      if (!Array.isArray(parsed)) throw new Error("Invalid persisted ingest queue");
      this.entries = parsed as DurableQueueEntry<T>[];
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      this.entries = [];
    }
    this.loaded = true;
  }

  private async persist() {
    const tempPath = `${this.filePath}.${process.pid}.tmp`;
    await writeFile(tempPath, JSON.stringify(this.entries), { encoding: "utf8", mode: 0o600 });
    await rename(tempPath, this.filePath);
  }

  async enqueue(entry: DurableQueueEntry<T>) {
    return this.serialize(async () => {
      await this.load();
      if (this.entries.some((current) => current.id === entry.id)) return;
      this.entries.push(entry);
      await this.persist();
    });
  }

  /** Returns only a seller's FIFO head; a failing head intentionally blocks later messages. */
  async head(userId: string, now = Date.now()): Promise<DurableQueueEntry<T> | null> {
    return this.serialize(async () => {
      await this.load();
      const entry = this.entries.find((candidate) => candidate.userId === userId);
      return entry && entry.nextAttemptAt <= now ? { ...entry } : null;
    });
  }

  async acknowledge(id: string) {
    return this.serialize(async () => {
      await this.load();
      this.entries = this.entries.filter((entry) => entry.id !== id);
      await this.persist();
    });
  }

  async defer(id: string, error: string, now = Date.now()) {
    return this.serialize(async () => {
      await this.load();
      const entry = this.entries.find((candidate) => candidate.id === id);
      if (!entry) return;
      entry.attempts += 1;
      entry.lastError = error;
      entry.nextAttemptAt = now + Math.min(1_000 * 2 ** Math.min(entry.attempts, 10), 15 * 60_000);
      await this.persist();
    });
  }

  async removeUser(userId: string) {
    return this.serialize(async () => {
      await this.load();
      this.entries = this.entries.filter((entry) => entry.userId !== userId);
      await this.persist();
    });
  }

  async list(): Promise<DurableQueueEntry<T>[]> {
    return this.serialize(async () => { await this.load(); return this.entries.map((entry) => ({ ...entry })); });
  }
}
