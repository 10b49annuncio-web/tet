# TET Information System — DEO Marthandam (Secondary)

Web application built from the Government Consolidation Workbook (`data/govt-consolidate.xlsx`) and the official DEO report template (`data/tet-information-format.pdf`) to collect teacher-wise **TET Passed Status** and **Applied Status** across all 63 Government High & Higher Secondary Schools in Marthandam Educational District.

## Roles & Default Credentials

- **School Login (`school`)**
  - **Username:** 11-digit School UDISE Code (e.g., `33300600708` for `GHSS KATTATHURAI`, or use the searchable school dropdown on the login screen)
  - **Default Password:** `school@123`
- **Admin Login (`admin`)**
  - **Username:** `admin`
  - **Default Password:** `deo@2026`

> Passwords can be changed in-app after signing in, and DEO Admin can reset any school's password from the **School Roll Editor** tab.

## MongoDB setup

Use Node.js 22.13 or newer. Connect to MongoDB Atlas or a MongoDB replica set.
The backend uses transactions for bulk updates, workbook imports, and school submissions.

Copy `.env.example` to `.env` and set `MONGODB_URI` to the connection string.
Set `MONGODB_DB` if you want a database name other than `tet_information`.
The Node server reads these values. Keep the connection string out of frontend configuration and version control.

### Migrate existing SQLite data

Stop the previous SQLite server so it cannot accept edits during the move. After installing
dependencies, run this command **before starting the MongoDB-backed server**:

```bash
npm run migrate:sqlite
```

The command reads `data/tet_system.db` and copies schools, teacher records, submission states,
users with their password hashes, and audit logs. It preserves numeric IDs and leaves the
SQLite file in place. The destination must be empty. To migrate a different SQLite file,
run `npm run migrate:sqlite -- "path/to/backup.db"`.

### Run the app

```bash
npm install
npm run build
npm start
```

The server serves the website and API at http://localhost:3001. For development with
hot reload, run `npm run dev`.

For a fresh installation, startup initializes the admin and imports the bundled workbook
if the school collection is empty. Change default account passwords before public use.
To explicitly replace the MongoDB teacher roster from the bundled workbook, run
`npm run seed`. Replacing the roster discards the current teacher records and their TET edits.

## Deploy to Vercel

Vercel builds the Vite frontend and runs the Express API at the same domain under `/api`.
Use a MongoDB Atlas cluster that the Vercel deployment can reach.

1. Import the repository into Vercel or run `npx vercel link` from this folder to sign in and link it to a project.
2. Point your local `.env` at Atlas and run `npm run migrate:sqlite` once to copy the existing data.
   Use an empty MongoDB database for migration. Change default admin and school passwords before
   making the app public.
3. In the Vercel project, add these server-side **Production** environment variables:
   - `MONGODB_URI` with the Atlas connection string.
   - `MONGODB_DB` with the database name used for migration. The default is `tet_information`.
   - `SESSION_SECRET` with a stable random value. Generate it locally with
     `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
4. Deploy production with `npx vercel --prod`.
5. Open the deployed URL and check that the school directory loads and you can sign in.

The local `data/` directory and `.env` files are excluded from deployment. The Vercel API uses
existing MongoDB records. Excel imports on Vercel are limited to 4 MB to leave room for the
multipart request overhead.
