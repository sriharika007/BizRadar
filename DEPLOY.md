# BizRadar: run it and put it online

Unzip the file. Open a terminal in the folder where you see `README.md`, `backend` and `frontend`.

## Run it on your computer

You need [Python](https://www.python.org/downloads/) 3.10 or newer and [Node](https://nodejs.org) 22 or newer.

**Install (only once)**

```
python -m pip install -r backend/requirements.txt
cd frontend
npm install
npm run build
cd ..
```

**Start**

```
python -m uvicorn backend.main:app --port 8000
```

Open http://localhost:8000. Press Ctrl + C to stop.

## Put it online

You need [Git](https://git-scm.com/downloads), a [GitHub](https://github.com) account and a [Vercel](https://vercel.com) account.

### 1. Send the code to GitHub

Make an empty repository called `bizradar` at https://github.com/new. Then run this with your own GitHub name:

```
git init
git add .
git commit -m "BizRadar AI"
git branch -M main
git remote add origin https://github.com/YOUR-GITHUB-NAME/bizradar.git
git push -u origin main
```

### 2. Backend

1. In Vercel press **New Project** and import `bizradar`.
2. Name: `bizradar-api`. Root Directory: `backend`.
3. Press **Deploy**, then copy the short address under **Domains**.

### 3. Database (keeps the accounts)

1. In the `bizradar-api` project open **Storage** and create a **Neon** database. Region: Singapore.
2. Connect it to `bizradar-api`.
3. Open **Deployments**, press the three dots on the newest one, then **Redeploy**.

### 4. Frontend

1. Press **New Project** and import `bizradar` again.
2. Name: `bizradar`. Root Directory: `frontend`.
3. Add an environment variable. Name: `BACKEND_URL`. Value: the address from step 2.
4. Press **Deploy**. The address under **Domains** is your website.

### Update it later

```
git add .
git commit -m "Update"
git push
```

## If it does not work

- **Git asks who you are:** run `git config --global user.name "Your Name"` and `git config --global user.email "you@example.com"`, then commit again.
- **The build fails:** check that Root Directory is `backend` or `frontend`, and that the frontend has `BACKEND_URL`.
- **Login fails:** open the backend address. It should say "The BizRadar API is running. Accounts are kept in the database." If it says they are not kept, do step 3 again.
