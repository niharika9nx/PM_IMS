# Business Management System

This app now includes a local API server backed by SQLite. The SQLite database and uploaded documents are saved outside the frontend build, in `data/` and `private-uploads/` by default. Do not delete these folders when deploying or backing up the system.

## Start for local use

1. Install dependencies with `npm install`.
2. Create the first Main Admin account: `npm run setup:admin -- admin@example.com 'a-long-password-12-or-more' 'Main Admin'`.
3. Start the app and API together with `npm run dev`.
4. Open `http://localhost:3000` and sign in with that account.
5. Add branches, then add Branch Manager and Worker accounts from Workers.

The first local run creates a private session-signing key in `data/session.key`. Keep it private and include it in secure backups. For production, set `NODE_ENV=production` and provide a random `IMS_SESSION_SECRET` with at least 32 characters. Put the database and uploaded documents on persistent storage with restricted filesystem access. Serve the app only over HTTPS and use an encrypted, tested backup plan.

For a single-server production run, build and start the API/static app with `npm start` after setting production environment variables. The production session cookie is marked `Secure`; therefore use HTTPS. Do not run multiple API instances against the same SQLite database file.

## Data locations and limits

- SQLite database: `data/ims.sqlite` (can be changed with `IMS_DATA_DIR`).
- Private uploaded files: `private-uploads/` (can be changed with `IMS_UPLOAD_DIR`).
- Supported uploads: PDF, JPG, JPEG and PNG, up to 10 MB per file.
- The API uses a single SQLite database file and is intended for a single server instance. Use a managed relational database and private object storage before horizontal scaling or multi-server deployment.

Document files are not served as public static assets. The API checks the signed-in user's role and assigned branch before returning a file. Passwords are stored as scrypt hashes. Session tokens expire after eight hours.
