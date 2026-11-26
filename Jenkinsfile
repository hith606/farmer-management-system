pipeline {
    agent any

    environment {
        APP_NAME             = 'farmer-management-system'
        COMPOSE_PROJECT_NAME = 'devops'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Build') {
            steps {
                sh 'node -v && npm -v'
                sh 'npm run build'
            }
        }

        stage('Test') {
            steps {
                sh 'npm test'
            }
        }

        stage('Docker Build & Deploy') {
            steps {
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
            }
        }

        stage('Health Check') {
            steps {
                sh '''
                    chmod +x scripts/healthcheck.sh
                    if [ -f /.dockerenv ]; then
                        ./scripts/healthcheck.sh "http://host.docker.internal:8090/api/health" 15 2
                    else
                        ./scripts/healthcheck.sh "http://localhost:8090/api/health" 15 2
                    fi
                '''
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
