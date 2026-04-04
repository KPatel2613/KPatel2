# Doctor–Patient Clinic App

Mobile-first clinic web app with patient (`index.html`) and doctor/admin (`admin.html`) portals.

## Files

- `index.html`: patient SPA booking, status tracking, receipt/PDF generation
- `admin.html`: doctor dashboard queue + prescription flow
- `firebase-client.js`: shared Supabase/Firebase-compatible client bootstrap + helpers
- `schema.sql`: SQL schema and RLS policies
- `app.yaml`: Google App Engine static deployment config

## Setup

1. Update credentials in `firebase-client.js`.
2. Run SQL in `schema.sql` inside your Supabase SQL editor.
3. Create private buckets:
   - `prescriptions/`
   - `receipts/`
   - `reports/`
   - `profile-photos/`

## Deploy on Google Cloud (App Engine)

```bash
gcloud auth login
gcloud config set project YOUR_GCP_PROJECT_ID
gcloud app create --region=us-central
gcloud app deploy app.yaml
```

Then open:

```bash
gcloud app browse
```

Admin panel path: `/admin`

## Notes

- Replace placeholder clinic details with real values in both HTML files.
- For production, move sensitive doctor checks from client-side to server-side/edge functions.
- Edge function stubs requested in prompt should be implemented in your Supabase Functions folder if using server workflows.
