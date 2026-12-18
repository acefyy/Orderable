# Orderable

Orderable helps small businesses in Pakistan review WhatsApp orders. Sellers can compare an order with the original messages, check delivery details and copy a suggested reply. Orderable does not send replies automatically.

## Try the demo

Use Node.js 22 or 24 and npm. No database, WhatsApp account or API key is needed.

```sh
npm ci
npm run dev
```

Open the address printed by Next.js. In **Orders**, filter by status and open a row to review the conversation. In **WhatsApp**, select a sample and choose **Process message**. The simulator uses predefined results, not the live extraction service. Demo edits are held in memory and can reset on restart.

## Project structure

| Directory                                    | Contents                                                      |
| -------------------------------------------- | ------------------------------------------------------------- |
| [app](app)                                   | Next.js pages and API routes                                  |
| [components/orderable](components/orderable) | Dashboard, order review and WhatsApp screens                  |
| [components](components)                     | Shared BoardUI controls and navigation                        |
| [lib](lib)                                   | Data access, authentication, sample data and order extraction |
| [drizzle](drizzle)                           | PostgreSQL migrations and schema snapshots                    |
| [worker](worker)                             | Standalone WhatsApp connection process                        |
| [styles](styles)                             | Theme, typography and global styles                           |
| [public/brand](public/brand)                 | Orderable logos and icons                                     |

## Configuration

See [.env.example](.env.example) for the available variables. Set them in the environment of the service that needs them. Keep secrets out of version control.

| Variable                                       | Purpose                                                                             |
| ---------------------------------------------- | ----------------------------------------------------------------------------------- |
| `DATABASE_URL`                                 | Neon PostgreSQL connection string. Leave empty for demo data.                       |
| `BETTER_AUTH_SECRET`                           | Random authentication secret of at least 32 characters.                             |
| `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL`       | Authentication base URL and public web origin.                                      |
| `GROQ_API_KEY`, `GROQ_EXTRACTION_INSTRUCTIONS` | Server-only key and extraction instructions for live Groq calls.                    |
| `GROQ_MODEL`                                   | Structured output model. Defaults to `openai/gpt-oss-120b`.                         |
| `WORKER_INTERNAL_SECRET`                       | Separate random secret of at least 32 characters, required to start the worker.     |
| `WHATSAPP_AUTH_DIR`                            | Private, persistent session directory. Use a protected volume outside the checkout. |

## Development and deployment

- Run `npm run lint` and `npm run typecheck` before committing.
- Run `npm run db:generate` after editing [the schema](lib/db/schema.ts). Review the SQL before running `npm run db:migrate` against a configured database.
- Build the web app with `npm run build` and serve it with `npm start`.
- Run `npm run worker` separately. The worker writes pairing data to its console and stores session files on disk. Restrict access to both.

**Deployment status:** Use sample data only. Database reads are not yet scoped to the signed-in seller, and order updates only change demo records. The worker can connect to WhatsApp but does not yet forward messages for extraction or storage. Dashboard pairing is not connected to the worker.
