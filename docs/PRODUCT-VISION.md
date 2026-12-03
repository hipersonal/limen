# Merkado product vision

This document records the product ideas developed before and alongside the
implementation. It describes the intended direction of Merkado, not a promise
that every capability exists today. For implemented behavior and known gaps,
see the [roadmap](../ROADMAP.md) and the
[staging handover](STAGING-HANDOVER-2026-12-01.md).

## 1. General concept

Merkado is a platform for popular, collaborative and community-based economic
activity. It aims to help people, independent workers, entrepreneurs and small
businesses exchange goods and services.

Its central combination is geographic proximity, community trust and active
circulation of offers and needs. The project starts in Mar del Plata, with the
possibility of expanding to other territories.

Original premise: **«El verdadero libre mercado es el popular»** ("The true
free market is the popular one").

### Usability and inclusive design

Usability, ergonomics and minimalism are product-wide design requirements.
Merkado should work for people with different levels of digital experience,
including people who do not consider themselves technically skilled. Each
screen should make it easy to understand where someone is, what they can do,
what just happened and how to continue or return. Prefer everyday language,
consistent and visible actions, decisions grouped by task, and secondary
options revealed when they are needed. Keep interaction effort low without
removing necessary instructions, privacy information, status feedback or ways
to recover from errors. The [UX/UI standard](ux-ui/UX-UI-STANDARD.md) defines
the practical interface and accessibility criteria for applying these
principles.

## 2. Listings and geolocation

Members should be able to publish:

- New and used goods.
- Professional services and trades.
- Handmade goods and small-business products.
- Goods available for barter.
- Requests for goods or services.

Listings are intended to appear on a map at an approximate location spanning a
few city blocks, without exposing a member's exact home address. Search should
support categories, keywords, distance and exchange mode: money, barter or
both.

The current implementation supports published goods and services, prices and
barter descriptions, map search and approximate public positions. Members can
also publish private goods/service needs, declare capacities and save interests
for new offers. These records specify cash, barter or either; deterministic
matching only connects compatible modes. Older records default to either mode.
Service publishers can add an optional free-form note about how or when the
service is provided; structured service modes and schedules are still
undefined.

## 3. Native barter

Barter is intended to be a first-class transaction flow, rather than only text
in a listing. An interested member should be able to choose one of their own
listings as an offer. The resulting negotiation should bring together:

- The original listing and the offered listing.
- A private conversation between both parties.
- Accept, reject and counter-offer actions.
- Confirmation of the exchange and a later rating.

This flow structures offers, counteroffers, negotiation messages and bilateral
completion confirmation, with an auditable transaction history. Offer,
acceptance, rejection, cancellation and each completion confirmation record the
acting member and timestamp. Members can choose one of their own published
listings as the offer. Accepting an exchange reserves each one-time listing in
the agreed pair; cancellation releases those reservations. After both members
confirm completion, one-time listings are marked sold and removed from public
discovery, while ongoing listings remain available. Existing accepted
exchanges from before this integration can finish only while their listings
remain available and no competing accepted exchange exists. Post-transaction
ratings and reputation remain future work. `/exchanges` redirects to Messages
for negotiation; the private `/my-transactions` view now provides a paginated
history of cash sales, service fulfillments and barters for both participants.
It does not yet support reciprocal ratings.

### Closing a sale, service or barter

A conversation tied to a listing provides a way to record cash sales or service
fulfillment: the seller reports the outcome, and the buyer confirms it or says
it did not happen. Barter follows its own proposal flow and completes only
after both members confirm. A chat message alone does not change listing or
transaction state.

The close action must also handle what remains available to the community:

- A one-off good with one unit can be marked sold and removed from active
  public results without deleting its history.
- A service or a repeatable offer can remain published and available for new
  clients after one transaction closes.
- Quantity, replenishable goods, partial fulfillment and corrections to an
  accidental close still need an explicit policy and state model. The platform
  should not assume every good is unique or every service is indefinitely
  available.

Both buyer and seller can see cash/service closures and barters in a private,
paginated **My transactions** history, with a link back to the conversation.
Once completion is verified, each participant could rate the other once for
that transaction. Eligibility, visibility, moderation, retention and abuse
controls for ratings must be designed before public reputation is shown.
Reciprocal ratings remain unimplemented. Verified transaction events can
inform future Karma, but its issuance and benefits remain separate product
decisions.

## 4. Push: active circulation, not a second marketplace

**Owner clarification (2026-12-03): normative product direction.** The current
Oportunidades implementation has drifted from the original push concept.
This section supersedes conflicting UX or workflow assumptions in the roadmap,
handover and historical progress log. Those records describe past work, not
requirements to preserve a complex interface.

A listing waits for someone to find it; a push seeks its recipient. A direct
push is an intentional offer to the network, delivered proactively only to
eligible members according to their declared interests and preferences. It is
not another searchable catalogue, nor merely an automatic notification for
every ordinary listing. A member may reuse an existing listing when offering
something, without being required to duplicate it or publish a listing first.

### Member experience

- In Cuenta/Perfil, members configure what offers they are open to receiving.
  Interests are persistent inbound filters, not a separate marketplace or
  collection of requests to manage. Use understandable categories, geography
  and exchange preferences where appropriate; make opting out easy.
- A member can explicitly choose to send an offer to the network (e.g.
  "Ofrecer a la comunidad"). The system handles audience selection; the sender
  does not select recipients or need to understand matching internals.
- Recipients receive relevant offers proactively in a simple in-app inbox or
  notification surface. They can inspect, ignore/dismiss or respond; responding
  should reuse existing private messaging where appropriate.
- Do not require four primary submenus such as Mis intereses, Mis oportunidades,
  Recibidos and Ofrecidos. Keep preferences in the profile, received offers in
  one obvious surface, and sent history secondary if useful. Exact navigation
  and wording may be refined through staging usability review.
- Example: a member offers a washing machine to the network; only eligible
  members whose preferences admit that offer receive it. An ordinary catalogue
  publication alone must not silently become a direct push.

### Reverse push

The original vision also includes asking the network for a need (e.g. 50 tea
sandwiches for Saturday), matching relevant providers. Preserve existing data
and useful backend capabilities, but do not make reverse push a prerequisite
for the direct-offer experience or expand its UX in this correction. Its final
member-facing workflow remains subject to separate owner review.

### Delivery and future monetization

Matching, deduplication, geographic reach, blocks, opt-outs, frequency limits,
privacy and authorization belong in the backend. Reuse existing tested
mechanisms where compatible; audit automatic listing fan-out and reconcile it
with explicit sender intent. Do not expose recipient interests or exact
locations to senders. A future paid/promoted push may have broader reach than
ordinary interest filters; this is a future product possibility, not permission
to implement billing, bypass consent or weaken blocks, privacy or abuse limits.
The precise promotional consent and delivery policy remains undecided.

### Implementation mandate for Codex

Treat this as an active product correction authorized by the owner, including
the UI changes needed for this feature despite the earlier general visual
review hold. Audit the existing Oportunidades UI, models, endpoints, matching,
notifications and tests against this contract. Reconcile ROADMAP and UX/UI
documentation; preserve compatible code and existing member data, using safe
migrations or compatibility paths if needed. Do not delete records or reset
staging. Keep unrelated features and paused Flutter work unchanged.

Implement the smallest coherent end-to-end experience, using shared design
tokens and accessible responsive components. Test explicit sending, matching
and nonmatching recipients, opt-outs, blocks, duplicate prevention, caps,
privacy, dismissal and response; verify ordinary publication does not trigger
an unsolicited direct push. Preserve marketplace, messaging and barter
regressions. Test on SQLite and PostgreSQL where available.

Deploy the corrected web/API to staging (CT108) with backup and rollback
procedure, not production. Verify the deployed flow with distinct test users,
including one matching and one nonmatching recipient, and mobile/desktop
rendering if browser access is available. Record actual results, limitations,
changed routes, migrations and deployment in GOAL-PROGRESS.md. If browser
verification is unavailable, state it explicitly and leave a concrete owner
review checklist. Do not declare completion solely from API tests.

Acceptance criterion: a first-time member can understand in everyday language
how to receive relevant offers, send an offer to the network, and respond to
one, without learning the internal opportunity/matching taxonomy.

## 5. Identity, trust and community

An earlier growth concept proposed progressive membership through cascading
invitations:

- A limited number of invitations per member.
- A record of who invited whom.
- A waiting list and invitation tokens.
- Progressive trust levels.
- Identity verification using national identity documents to limit duplicate
  accounts.
- Reputation based on completed transactions.

The aim is organic growth through recommendations and trusted relationships.
The current project has operator-managed single-use invitations, but not
member-issued invitations, invitation relationships/quotas, identity
verification or transaction reputation. Identity document handling would
require a separate privacy, security and legal design before implementation.

## 6. Karma

Karma is envisioned as recognition for positive community participation. It
could be earned through successful transactions, completed exchanges and
ratings. A future transaction history should supply auditable events for this
calculation; a conversation or an unconfirmed seller signal alone should not
award Karma.

In discussions during 2025, the original community-currency idea evolved
toward benefits granted by the platform. Karma might unlock discounts,
additional features or other ecosystem benefits without necessarily becoming
a currency transferable between members. Issuance, spending, expiry and abuse
prevention rules remain to be designed. Karma is not currently implemented;
completed exchanges are recorded but do not grant points or benefits.

## 7. Classification and semantic intelligence

Listings may belong to multiple categories and have visible tags. Internal
"shadow tags" were also proposed to improve classification, audience matching
and discovery without displaying every classification to members.

Artificial intelligence could later interpret offers and requests semantically
and improve matching without relying only on rigid categories. The web category
catalogue is now stored per instance and text search runs in the API. Listings
have one configured category and visible tags; those tags participate in
deterministic need and interest matching. Multiple category assignments,
private shadow tags and semantic matching are not implemented.

## 8. WhatsApp integration

WhatsApp is intended as a complement to Merkado, not a replacement. A bot could
let members browse goods and services, receive notifications, express needs
and reach listings without continually opening the app. No WhatsApp bot or
integration is currently implemented.

## 9. Territorial identity

Participating businesses and makers could use physical identity materials,
such as stickers, credentials or membership badges. This would extend
Merkado's identity into local streets and strengthen recognition of the
community. The program and its assets remain future work.

## 10. Economic sustainability

The initial model proposes free access to essential features, with a possible
later move toward freemium. Options considered include:

- Featured listings.
- Memberships and premium features.
- Logistics services.
- Payment integrations.
- Transaction guarantees.
- Commercial partnerships.

Traditional advertising is not a priority for the initial stage. No paid plan,
payment integration, logistics service or transaction guarantee is currently
implemented.

## 11. Strategic difference

Merkado does not aim to be only a catalogue of goods and services or another
Facebook Marketplace. It aims to become an active community economic network
that connects offers and needs, supports exchange, builds trust and creates
economic opportunities within a territory.

A traditional marketplace waits for someone to search for what another person
has posted. Merkado's longer-term ambition is to mobilize its community and
help create that encounter.
