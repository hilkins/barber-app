# Design Doc — App de réservation coiffeur

## Contexte

Le client (coiffeur avec plusieurs employés) utilise actuellement Planity (~800€/an). L'objectif est de développer une app sur-mesure qui :
- Coûte significativement moins cher en infrastructure (~108-384€/an)
- Intègre nativement SumUp (déjà utilisé pour les paiements en salon)
- Offre un système de fidélité personnalisé (carte de tampons)
- Donne au coiffeur la propriété de ses données clients
- Permette un KPI dashboard en phase 2

**Scope Phase 1 :** un seul salon, plusieurs coiffeurs. La table `salons` est prévue dès maintenant pour éviter une migration future, mais le multi-salon n'est pas fonctionnel en phase 1.

---

## Stack technique

| Couche | Techno | Justification |
|--------|--------|---------------|
| Full-stack | **Next.js 15** (App Router + Server Actions) | SSR pour les pages publiques/SEO, Server Actions pour les mutations, un seul service |
| Hébergement | **Railway / Render / Hetzner+Coolify** (5-10€/mois) | Usage commercial autorisé, full Next.js, déploiement auto depuis Git. À choisir au moment du déploiement. |
| Base de données | **Supabase Free** (PostgreSQL 500MB) | Gratuit, managé, ne pause pas si trafic quotidien |
| Auth | **Supabase Auth** | OAuth Google natif, sessions JWT, 50k MAU gratuit |
| Paiement | **SumUp API** | Partenaire existant, empreinte carte (pré-autorisation) pour sécuriser les RDV |
| Email | **Brevo** (free 300/jour) | Email transactionnel, confirmations et rappels J-1 |
| SMS | **Connecteur abstrait** (`ISmsProvider`) | Provider swappable : OVHcloud, Brevo SMS, Orange Business ou autre — à décider post-lancement |
| Cron jobs | **Trigger.dev** (free 50k runs/mois) | Rappels J-1 automatiques, nettoyage des réservations expirées |
| UI | **Tailwind CSS + shadcn/ui** | Design system accessible et maintenable |

**Budget estimé : ~5-10€/mois (hors SMS) → ~30-35€/mois (avec SMS opt-in ~500/mois)**
**Comparaison Planity : ~67€/mois (800€/an) → économie de 32-62€/mois**
**Hébergement : Railway / Render / Hetzner+Coolify — à choisir au déploiement**

**Note sécurité :** La sécurité d'accès aux données est assurée par les Server Actions (côté serveur uniquement, jamais de requête Supabase depuis le client). Le Supabase client SDK n'est pas exposé côté navigateur — les RLS Postgres ne sont donc pas nécessaires. Les Server Actions vérifient la session et le rôle avant chaque opération.

---

## Architecture

```
Internet
   │
   ├── Pages publiques (SSR / SEO)
   │     Landing salon, profils coiffeurs, catalogue, tunnel réservation
   │
   ├── Espace client (auth requise)
   │     Historique RDV, carte fidélité, profil
   │
   ├── Dashboard coiffeur (auth + rôle barber)
   │     Agenda, disponibilités, gestion RDV, déclenchement no-show
   │
   └── Admin salon (auth + rôle owner)
         Gestion coiffeurs, services, config salon, clé SumUp
         Phase 2 : KPI dashboard

Next.js 15 (Railway)
   ├── /app                    ← Pages et layouts
   ├── /app/api/webhooks      ← Webhooks SumUp + SMS delivery receipts
   └── Server Actions          ← Toutes les mutations (vérifient session + rôle)
         │
         ├── Supabase PostgreSQL   ← BDD + Auth
         ├── SumUp API             ← Empreinte carte
         ├── Brevo API             ← Emails
         ├── ISmsProvider          ← SMS (connecteur swappable)
         └── Trigger.dev           ← Cron jobs
```

---

## Modèle de données

### Rôles utilisateur
Un utilisateur peut avoir plusieurs rôles (ex: owner qui est aussi barber). Stocké en tableau.
- `client` — réserve des RDV, cumule des tampons
- `barber` — gère son agenda et ses disponibilités
- `owner` — admin du salon

### Entités principales

**users** (table profil liée à Supabase Auth)
```
id (uuid, FK auth.users), email, full_name, phone,
roles (text[] — ex: ['barber', 'owner']),
sms_opt_in (boolean, default false),
created_at, updated_at
```

**salons**
```
id, name, description, address, phone,
opening_hours (JSONB),
cancellation_window_hours (int, default 24),
owner_id (FK users),
created_at
```
> **Phase 1 :** la clé API SumUp est une variable d'environnement Railway unique (`SUMUP_API_KEY`). Le champ n'est pas en base en phase 1 — réservé pour la phase multi-salon. Un seul compte SumUp pour le salon.

**barbers**
```
id, user_id (FK users), salon_id (FK salons),
bio, photo_url, is_active, created_at
```

**services**
```
id, salon_id (FK salons), name, duration_min, price_cents, is_active
```

**barber_services** (pivot)
```
barber_id (FK barbers), service_id (FK services)
```

**availabilities** (disponibilités récurrentes)
```
id, barber_id (FK barbers), day_of_week (0-6),
start_time (time), end_time (time)
```

**availability_exceptions** (congés, retards, départs anticipés)
```
id, barber_id (FK barbers), date (date),
unavailable_all_day (boolean, default true),
start_time (time, nullable — utilisé uniquement si unavailable_all_day = false),
end_time (time, nullable — utilisé uniquement si unavailable_all_day = false),
note (text)
```
> Sémantique : `unavailable_all_day = true` → journée entière bloquée (start/end ignorés). `unavailable_all_day = false` + start/end → plage horaire réduite ce jour-là (ex: arrivée tardive 11h-18h au lieu de 9h-18h).

**bookings**
```
id, salon_id (FK salons), client_id (FK users, nullable pour guests),
barber_id (FK barbers), service_id (FK services),
guest_email (text, nullable — si réservation sans compte),
start_at (timestamptz), end_at (timestamptz),
status (pending | confirmed | completed | cancelled | no_show | no_show_failed),
sumup_checkout_id (text),
sumup_authorized_amount_cents (int),
sumup_auth_expires_at (timestamptz — 7 jours après AUTHORIZE),
lock_expires_at (timestamptz — verrou tunnel, 10 min),
cancellation_reason (text),
cancelled_by (FK users, nullable),
created_at
```

**loyalty_cards**
```
id, client_id (FK users), salon_id (FK salons),
stamp_count (int, default 0), total_visits (int, default 0),
created_at, updated_at
```

**loyalty_rewards** (seuils configurés par l'owner)
```
id, salon_id (FK salons), stamps_required (int),
reward_description (text), is_active (boolean)
```

**loyalty_redemptions**
```
id, loyalty_card_id (FK loyalty_cards),
booking_id (FK bookings), reward_id (FK loyalty_rewards),
validated_by (FK users — barber qui a validé),
redeemed_at (timestamptz)
```

**loyalty_stamp_events** (idempotence des tampons)
```
id, booking_id (FK bookings, UNIQUE), loyalty_card_id (FK loyalty_cards),
created_at
```
> Contrainte `UNIQUE (booking_id)` garantit qu'un seul tampon est attribué par booking, même si le cron se déclenche plusieurs fois.

**sms_logs** (traçabilité indépendante du provider)
```
id, booking_id (FK bookings),
phone_hash (text — hash SHA-256 du numéro, pour RGPD),
provider (text), message_id (text),
status (sent | delivered | failed),
sent_at (timestamptz), updated_at (timestamptz), error (text)
```
> Le numéro de téléphone est hashé : la traçabilité est conservée sans stocker de donnée personnelle en clair.

---

## Modules détaillés

### 1. Tunnel de réservation (public)

**Étapes :**
1. Choisir un coiffeur (ou "peu importe" → affectation automatique)
2. Choisir une prestation (durée + prix affichés)
3. Choisir un créneau (calendrier des disponibilités)
4. S'identifier (Google OAuth ou guest avec email)
5. Empreinte carte SumUp (pré-autorisation, non débitée)
6. Confirmation → Email immédiat + SMS si opt-in activé

**Règles métier :**
- **Verrou de créneau :** à l'entrée de l'étape 3, un `booking` en statut `pending` est créé avec `lock_expires_at = now() + 10 min`. Un créneau n'est disponible que s'il n'existe aucun booking actif dessus. Contrainte PostgreSQL :
  ```sql
  CREATE UNIQUE INDEX bookings_slot_lock
    ON bookings (barber_id, start_at)
    WHERE status IN ('pending', 'confirmed');
  ```
  L'insertion est faite dans une transaction — en cas de conflit, PostgreSQL rejette et le client voit "créneau indisponible".
- **Guest checkout :** `bookings.client_id` reste `NULL` pour les guests, seul `guest_email` est renseigné. Aucun enregistrement `users` n'est créé (évite le conflit avec `FK auth.users`). Si le guest crée un compte avec le même email, ses `bookings` où `guest_email = users.email` lui sont rattachés à la connexion. Les tampons ne sont **pas** attribués rétroactivement (politique explicite).
- **"Peu importe" :** affectation au barber ayant le moins de réservations sur le créneau demandé (least-booked first). En cas d'égalité, ordre alphabétique par `full_name` (déterministe).
- **Annulation libre** jusqu'à `cancellation_window_hours` heures avant le RDV (configurable par l'owner, défaut 24h). Au-delà, annulation bloquée côté UI (à discuter avec le client si une pénalité partielle est souhaitée — hors scope Phase 1).
- **No-show :** le coiffeur déclenche manuellement le débit SumUp depuis son dashboard.

### 2. Système de fidélité (carte de tampons)

- 1 visite passée au statut `completed` = 1 tampon automatiquement attribué
- L'owner configure le seuil dans `loyalty_rewards` (ex: 10 tampons = 1 coupe offerte)
- Le client voit sa progression dans son espace
- Le barber valide le rachat depuis son dashboard → `loyalty_redemptions` enregistré avec `validated_by`
- Les guests ne cumulent pas de tampons

### 3. Gestion des disponibilités (barber dashboard)

- Disponibilités récurrentes par jour de semaine via `availabilities`
- Exceptions ponctuelles (demi-journées incluses) via `availability_exceptions`
- Vue agenda semaine avec tous les RDV
- Annulation d'un RDV par le barber → `cancelled_by` = barber_id, notification email automatique au client, autorisation SumUp libérée

### 4. Connecteur SMS (ISmsProvider)

```typescript
interface ISmsProvider {
  sendSms(
    to: string,
    message: string
  ): Promise<{ success: boolean; messageId?: string; error?: string }>
}

// Provider actif via SMS_PROVIDER=brevo|ovh|orange
class BrevoSmsProvider implements ISmsProvider { ... }
class OvhSmsProvider implements ISmsProvider { ... }
class OrangeBusinessSmsProvider implements ISmsProvider { ... }
```

**Webhook delivery receipts :** chaque provider envoie des callbacks de livraison vers `/api/webhooks/sms-delivery`. Le handler met à jour `sms_logs.status` et `sms_logs.updated_at`.

**Opt-out / STOP :** le champ `users.sms_opt_in` est mis à `false` dès réception d'un STOP (via webhook provider). Les SMS sont ignorés si `sms_opt_in = false`.

### 5. Notifications automatiques (Trigger.dev)

- **J-1 à 10h00 :** rappel email + SMS (si `sms_opt_in = true`) pour chaque booking `confirmed` du lendemain
- **Après passage au statut `completed` :** attribution automatique d'un tampon sur `loyalty_cards`. Idempotence garantie par une contrainte `UNIQUE (booking_id)` sur une table `loyalty_stamp_events` — un booking ne peut générer qu'un seul tampon même si le handler se déclenche plusieurs fois.
- **Nettoyage toutes les 5 min :** bookings `pending` dont `lock_expires_at < now()` → supprimés (créneau libéré)
- **Expiration SumUp :** bookings `confirmed` dont `sumup_auth_expires_at < now()` → alerter l'owner (la ré-autorisation est manuelle via SumUp)

---

## Flux SumUp — Empreinte carte

1. Client arrive à l'étape 5 du tunnel
2. Server Action → SumUp API : crée un `checkout` de type `AUTHORIZE`
3. Client saisit sa carte dans le widget SumUp (hosted fields, PCI-compliant)
4. SumUp webhook → `/api/webhooks/sumup` : statut `AUTHORIZED` reçu
5. `bookings.status` passe à `confirmed`, `sumup_auth_expires_at` = now() + 7 jours
6. **No-show** → barber clique → Server Action → SumUp `capture` → débit effectif. Si le `capture` échoue (autorisation expirée, carte invalide) → `sms_logs`-like error enregistré, alerte owner dans le dashboard, booking marqué `no_show_failed` pour traitement manuel.
7. **RDV honoré** → Server Action → SumUp `cancel_authorization` → aucun débit
8. **Timeout webhook :** si `/api/webhooks/sumup` n'est pas appelé dans les 5 min après l'étape 3, le cron de nettoyage supprime le booking `pending` (créneau libéré), le client reçoit un email d'échec lui demandant de recommencer.

---

## RGPD & Sécurité

- **Hébergement EU :** Supabase région EU (Frankfurt)
- **Clé SumUp :** stockée uniquement en variable d'environnement Railway, jamais en base
- **Numéros de téléphone SMS :** hashés (SHA-256) dans `sms_logs`, numéro en clair uniquement dans `users.phone`
- **Opt-in SMS explicite :** case à cocher à l'étape 4 du tunnel, `users.sms_opt_in` par défaut `false`
- **Droit à l'oubli :** suppression via anonymisation (pas suppression hard) — `users.email` → hash, `users.full_name` → "Utilisateur supprimé", `users.phone` → null. Les `bookings` sont conservés pour obligation légale comptable (10 ans, droit commercial français). Les `loyalty_cards` sont supprimés.
- **Rate limiting :** middleware Next.js sur le tunnel de réservation (max 10 req/min par IP) pour limiter les appels SumUp non autorisés
- **Mentions légales + CGU :** template à fournir au client (hors scope développement)

---

## Phases de développement

### Phase 1 (MVP)
- [ ] Setup projet Next.js + Railway + Supabase
- [ ] Auth Supabase (Google OAuth + email/password)
- [ ] Modèle de données + migrations SQL
- [ ] Pages publiques (landing, profils coiffeurs, services, SEO)
- [ ] Génération des créneaux depuis availabilities + exceptions
- [ ] Tunnel de réservation 6 étapes (verrou PostgreSQL, guest checkout)
- [ ] Intégration SumUp (authorize via webhook + capture no-show + cancel)
- [ ] Dashboard barber (agenda semaine, gestion RDV, validation rewards)
- [ ] Dashboard admin owner (CRUD coiffeurs/services, config salon, config fidélité)
- [ ] Système de fidélité (tampons + rewards + redemptions)
- [ ] Notifications email Brevo (confirmation + rappel J-1)
- [ ] SMS connector abstrait + 1 implémentation initiale + webhook delivery
- [ ] Cron jobs Trigger.dev (rappels J-1, nettoyage verrous, alerte expiration SumUp)

### Phase 2 (KPI Dashboard — à spécifier avec le client)
- [ ] Revenus par période / par coiffeur
- [ ] Taux de no-show
- [ ] Services les plus populaires
- [ ] Évolution de la clientèle
- [ ] Taux de fidélité / tampons distribués

---

## Vérification

1. **Tunnel complet :** réserver un RDV de A à Z → email reçu, `bookings.status = confirmed`, `sumup_checkout_id` renseigné
2. **Race condition :** deux onglets simultanés sur le même créneau → un seul confirme, l'autre voit "créneau indisponible"
3. **No-show :** dashboard barber → déclencher → vérifier débit SumUp sandbox
4. **RDV honoré :** marquer `completed` → tampon ajouté, `loyalty_cards.stamp_count` incrémenté
5. **Rachat reward :** barber valide reward → `loyalty_redemptions` créé avec `validated_by`
6. **Rappel J-1 :** déclencher manuellement le cron → email + SMS reçus, `sms_logs.status = sent`
7. **Annulation barber :** barber annule → `cancelled_by` renseigné, email client envoyé, SumUp auth libérée
8. **Guest → compte :** réserver en guest puis créer un compte avec même email → historique visible, 0 tampon rétroactif
9. **No-show capture failure :** simuler un échec SumUp capture → booking en `no_show_failed`, alerte visible dans le dashboard owner
10. **RGPD anonymisation :** déclencher la suppression → champs anonymisés, bookings conservés
11. **Smoke test infra :** `railway logs` propre, connexion Supabase OK, crons planifiés sur Trigger.dev
