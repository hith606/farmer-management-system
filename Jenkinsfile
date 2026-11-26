pipeline {
    agent any

    environment {
        APP_NAME             = 'farmer-management-system'
        COMPOSE_PROJECT_NAME = 'agritrack-fms'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Build') {
            steps {
                script {
                    if (isUnix()) {
                        sh 'node -v && npm -v && npm run build'
                    } else {
                        bat 'node -v && npm -v && npm run build'
                    }
                }
            }
        }

        stage('Test') {
            steps {
                script {
                    if (isUnix()) {
                        sh 'npm test'
                    } else {
                        bat 'npm test'
                    }
                }
            }
        }

        stage('Docker Build & Deploy') {
            steps {
                script {
                    if (isUnix()) {
                        sh '''
                            if docker compose version >/dev/null 2>&1; then
                                docker compose up -d --build --remove-orphans
                            elif command -v docker-compose >/dev/null 2>&1; then
                                docker-compose up -d --build --remove-orphans
                            else
                                echo "Docker Compose not installed inside agent"
                                exit 1
                            fi
                        '''
                    } else {
                        bat 'docker compose up -d --build --remove-orphans'
                    }
                }
            }
        }

        stage('Health Check') {
            steps {
                script {
                    if (isUnix()) {
                        sh '''
                            chmod +x scripts/healthcheck.sh
                            if [ -f /.dockerenv ]; then
                                ./scripts/healthcheck.sh "http://host.docker.internal:8090/api/health" 15 2
                            else
                                ./scripts/healthcheck.sh "http://localhost:8090/api/health" 15 2
                            fi
                        '''
                    } else {
                        powershell '''
                            $ok = $false
                            for ($i = 1; $i -le 15; $i++) {
                                try {
                                    $res = Invoke-RestMethod -Uri "http://localhost:8090/api/health" -TimeoutSec 3
                                    if ($res.status -eq "ok") {
                                        Write-Host "Health check PASSED on attempt $i!"
                                        $ok = $true
                                        break
                                    }
                                } catch {
                                    Write-Host "Attempt $i/15 failed. Retrying in 2s..."
                                    Start-Sleep -Seconds 2
                                }
                            }
                            if (-not $ok) { exit 1 }
                        '''
                    }
                }
            }
        }
    }

    post {
        success {
            echo "Pipeline succeeded! Farmer Management System is live on http://localhost:8090"
        }
        failure {
            echo "Pipeline failed. Check console output for errors."
        }
    }
}
