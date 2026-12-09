# Bloodline frontend workspace

React dashboard for the Bloodline Inventory API in `backend-cia`. Render builds the integrated copy from `backend-cia/frontend`.

## Run locally

1. Start the API from the `backend-cia` folder with `npm start` (default: `http://localhost:3001`).
2. From this folder, install dependencies and start the frontend:

   ```bash
   npm ci
   npm run dev
   ```

3. Open the Vite URL shown in the terminal and sign in with one of the demo accounts:
   - Admin: `admin` / `admin123`
   - Member: `user` / `user123`

The frontend uses the signed Bearer token returned by the API login. Local demo accounts are available only in the Vite development build. For a different API origin, set `VITE_API_URL` before starting or building the app. The default is `http://localhost:3001`.
