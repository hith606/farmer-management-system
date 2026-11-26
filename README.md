# AgriTrack — Farmer Management System

A simple full-stack Farmer Management System built with **HTML, CSS, JavaScript, Node.js, npm, Nginx, Docker, Docker Compose, Shell Scripts, Jenkins, Git, and GitHub**.

## Project Structure

```text
├── public/                     # Frontend (HTML, CSS, JS)
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── src/                        # Node.js backend & JSON persistence
│   ├── server.js
│   └── store.js
├── test/                       # Automated Node.js test suite
│   └── app.test.js
├── nginx/                      # Nginx reverse proxy & image
│   ├── default.conf
│   └── Dockerfile
├── scripts/                    # Build & shell automation scripts
│   ├── build.js
│   ├── deploy.sh
│   ├── healthcheck.sh
│   └── backup.sh
├── Dockerfile                  # Node.js app container
├── Dockerfile.jenkins          # Jenkins CI container with Node.js + Docker CLI
├── docker-compose.yml          # App + Nginx stack
├── docker-compose.jenkins.yml  # Jenkins CI server stack
├── Jenkinsfile                 # Declarative CI/CD pipeline
└── package.json
```

---

## 1. Run Locally with Node.js & npm

```powershell
npm run build
npm test
npm start
```

Open `http://localhost:3000`.

---

## 2. Run with Docker Desktop, Docker Compose & Nginx

Make sure **Docker Desktop** is open and running.

```powershell
docker compose up -d --build
```

- Web App (via Nginx reverse proxy): `http://localhost:8090`
- API Health Check: `http://localhost:8090/api/health`
- Stop containers: `docker compose down`

Or use the shell automation scripts (in Git Bash / WSL / Linux):

```bash
chmod +x scripts/*.sh
./scripts/deploy.sh
./scripts/healthcheck.sh http://localhost:8090/api/health
./scripts/backup.sh
```

---

## 3. Connect Git & Push to GitHub

1. Create an empty repository on GitHub (e.g., `farmer-management-system`).
2. Initialize and push from your project folder:

```powershell
git init
git add .
git commit -m "Initial Farmer Management System with Docker, Nginx, and Jenkins CI/CD"
git branch -M main
git remote add origin https://github.com/<YOUR_USERNAME>/farmer-management-system.git
git push -u origin main
```

---

## 4. Connect Jenkins + Docker Desktop + GitHub

### Step A: Start Jenkins in Docker Desktop

```powershell
docker compose -f docker-compose.jenkins.yml up -d --build
```

This builds `Dockerfile.jenkins` (Jenkins LTS + Node.js 22 + Docker CLI + Docker Compose) and shares Docker Desktop's socket (`/var/run/docker.sock`) so Jenkins can build and deploy containers directly.

### Step B: Unlock & Configure Jenkins

1. Open `http://localhost:8081` in your browser.
2. Get the initial admin password:
   ```powershell
   docker exec jenkins-ci cat /var/jenkins_home/secrets/initialAdminPassword
   ```
3. Paste the password and choose **Install suggested plugins**.
4. Create your admin user.

### Step C: Create the Pipeline Job Connected to GitHub

1. In Jenkins Dashboard, click **New Item**.
2. Enter name `farmer-management-system`, select **Pipeline**, and click **OK**.
3. Under **Build Triggers**, check **GitHub hook trigger for GITScm polling** (or **Poll SCM** with `H/5 * * * *` if running locally without a public webhook).
4. Under **Pipeline**:
   - **Definition**: `Pipeline script from SCM`
   - **SCM**: `Git`
   - **Repository URL**: `https://github.com/<YOUR_USERNAME>/farmer-management-system.git`
   - **Branch Specifier**: `*/main`
   - **Script Path**: `Jenkinsfile`
5. Click **Save**, then click **Build Now**.

### Step D: Verify Automatic Deployment

- Jenkins will run: `Checkout -> Build -> Test -> Docker Build & Deploy -> Health Check`.
- Once green, open `http://localhost:8090` to view the live Nginx-proxied Farmer Management System!
