# TaskFlow — Gestion de tâches avec chaîne DevOps complète

Projet individuel EMSI 4DSIO — Cahier des charges « Projet DevOps : CI/CD, IaC, Cloud et Monitoring ».

Application web : inscription/connexion, CRUD de tâches, statuts (À faire / En cours / Terminé),
priorités, échéances, tableau de bord avec statistiques.

## Structure

```
taskflow/
├── backend/            API Node.js + Express + PostgreSQL (tests Jest)
├── frontend/           React (Vite) servi par Nginx non root
├── docker-compose.yml  Pile locale : db + backend + frontend
├── .github/workflows/  CI/CD GitHub Actions            (partie 2)
├── k8s/                Manifests Kubernetes (Minikube)  (partie 3)
├── terraform/          Provisionnement cloud            (partie 4)
├── ansible/            Configuration des hôtes          (partie 4)
├── monitoring/         Prometheus, Grafana, Loki        (partie 5)
├── scripts/            Scripts utilitaires
└── docs/               Architecture, rapport            (partie 6)
```

## Démarrage rapide (Docker Compose)

```bash
cp .env.example .env
# éditer .env : mots de passe et JWT_SECRET (openssl rand -hex 32)
docker compose up --build
```

Application : http://localhost:8080 — le frontend relaie `/api` vers le backend.

## Développement sans Docker

```bash
# 1. base PostgreSQL locale (ou : docker compose up db, en exposant le port 5432)
# 2. backend
cd backend && npm install
DATABASE_URL=postgres://taskflow:motdepasse@localhost:5432/taskflow \
JWT_SECRET=un-secret-de-16-caracteres-minimum npm run dev
# 3. frontend (autre terminal)
cd frontend && npm install && npm run dev      # http://localhost:5173
```

## Tests

```bash
cd backend && npm test      # 13 tests d'intégration + rapport de couverture (coverage/lcov.info)
```

## API

| Méthode | Route | Description |
|---|---|---|
| POST | `/api/auth/register` | Inscription → `{ token, user }` |
| POST | `/api/auth/login` | Connexion → `{ token, user }` |
| GET/POST | `/api/tasks` | Lister (`?status=&priority=&q=`) / créer |
| GET/PUT/DELETE | `/api/tasks/:id` | Lire / modifier (partiel) / supprimer |
| GET | `/api/stats` | Compteurs, retards, taux de complétion |
| GET | `/health`, `/ready` | Sondes liveness / readiness (Kubernetes) |
| GET | `/metrics` | Métriques Prometheus |

## Sécurité (déjà en place)

Mots de passe hachés (bcrypt), JWT 8 h, validation zod, requêtes SQL paramétrées, Helmet,
limitation de débit sur `/api/auth`, isolation des données par utilisateur, images Docker non root,
aucun secret dans le code ni dans les images.
