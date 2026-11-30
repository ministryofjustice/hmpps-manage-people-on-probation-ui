# Person header

## Introduction

The person header is the banner at the top of every page about a person on probation. It shows who the person is, their current status, and their key risk information, so practitioners always have the essentials in view.

It is built as a shared component in the MPoP frontend components library, `@ministryofjustice/hmpps-mpop-frontend-components-lib`. Manage People on Probation (MPoP) and Supervision Contacts both use it, and any other HMPPS service can add it in the same way.

The library provides:

- the templates and styles for the header
- the API clients and logic to fetch and combine the data it needs
- the error messages shown when some of that data can't be loaded

Each service provides its own authentication, routes, session caching and feature flags.

## Features

### Banner

- **Photo:**
  - The person's online check-in photo, if they have one.
  - Otherwise, their prison photo from the Core Person Record.
  - No placeholder is shown when there is no photo.
- **Name and status tag**, for example "In custody", "Recalled", "Unlawfully at large", "In breach" or "Deceased".
  - The status comes from Prisoner Search.
  - If Prisoner Search doesn't give one, it comes from the Supervision Package API.
- **CRN and date of birth.**
- **Tier**, linking to the tier history, with "(provisional)" where it applies.
- **Managed by:** the responsible officer and their location, linking to the staff contacts page.

### Risks

- **ARNS risk badges:** Risk of serious harm (ROSH), combined serious reoffending predictor and RSR. The ROSH level can come from ARNS or from NDelius.
- **NDelius risk flags:** shown as badges, with a link to the rest when there are more.
- **Hide or show the risk flags (optional):** intended for transactional journeys such as arranging an appointment or adding a contact.

### Errors

If some information can't be retrieved, the page still loads. The affected item isn't shown, and a "There is a problem" alert above the header explains what's missing:

| Problem | Message |
| --- | --- |
| ARNS is unavailable | Risk information from the ARNS service is currently unavailable. |
| No photo could be loaded because a photo API failed | Photo is currently unavailable. |
| No status could be worked out because the Supervision Package API failed | Status information is currently unavailable. |
| Some throughcare information failed (MPoP Overview only) | Some throughcare information is currently unavailable. |
| All throughcare information failed (MPoP Overview only) | Throughcare information is currently unavailable. |

- When there is one message, it is shown as text. When there are several, they are shown as a bulleted list in the order above.
- A person who simply has no photo, or no supervision package, is not treated as an error.

### Accessibility

The header is built from GOV.UK and MoJ Frontend components and follows WCAG 2.1 AA:

- The photo has alt text.
- The hide/show toggle is a keyboard-accessible button.
- The error alert uses the MoJ alert component.

## How to add it to another service

### 1. Install the packages

```bash
npm install @ministryofjustice/hmpps-mpop-frontend-components-lib
npm install @ministryofjustice/hmpps-arns-frontend-components-lib   # only needed for the ARNS risk badges
```

Your service also needs `govuk-frontend` and `@ministryofjustice/frontend`.

### 2. Add the styles and scripts

In your SCSS entry point:

```scss
@import '@ministryofjustice/hmpps-mpop-frontend-components-lib/dist/all';
@import '@ministryofjustice/hmpps-arns-frontend-components-lib/dist/all';
```

In your JavaScript entry point, alongside GOV.UK and MoJ Frontend. This is needed for the hide/show risk flags toggle:

```js
import * as mpopFrontend from '@ministryofjustice/hmpps-mpop-frontend-components-lib/dist/js/all'

mpopFrontend.initAll()
```

### 3. Set up Nunjucks

Add the library's templates to your Nunjucks paths, then register its setup. `mpopNunjucksSetup` adds the filters the components use and the `toPersonHeaderParams` global:

```ts
import { mpopNunjucksSetup } from '@ministryofjustice/hmpps-mpop-frontend-components-lib'
import { arnsNunjucksSetup } from '@ministryofjustice/hmpps-arns-frontend-components-lib'

const env = nunjucks.configure([
  'server/views',
  'node_modules/govuk-frontend/dist',
  'node_modules/@ministryofjustice/frontend',
  'node_modules/@ministryofjustice/hmpps-arns-frontend-components-lib/dist',
  'node_modules/@ministryofjustice/hmpps-mpop-frontend-components-lib/dist',
])
mpopNunjucksSetup(env)
arnsNunjucksSetup(env)
```

### 4. Configure the API clients

Create one `MPoPComponents` instance with your `AuthenticationClient`, your logger, and a config for each API:

```ts
import { MPoPComponents } from '@ministryofjustice/hmpps-mpop-frontend-components-lib'

const mpopComponents = new MPoPComponents(
  authenticationClient,
  {
    ...config.apis.tierApi, // base config, used for the Tier API
    masApiConfig: config.apis.masApi,
    supervisionPackageApiConfig: config.apis.supervisionPackageApi,
    prisonerSearchApiConfig: config.apis.prisonerSearchApi,
    personRecordApiConfig: config.apis.personRecordApi,
    eSupervisionApiConfig: config.apis.eSupervisionApi,
  },
  logger,
)
```

Each config needs a `url`, `timeout` and `agent`, as `ApiConfig` from `@ministryofjustice/hmpps-rest-client` requires.

#### API permissions

The header calls each API with your service's system (client credentials) token, so your HMPPS Auth client needs a role for each API you use. These roles are taken from MPoP's client in dev. Roles marked "to confirm" are the most likely match on MPoP's client, but haven't been checked with the API's owners.

| API | Used for | Role | If the role is missing |
| --- | --- | --- | --- |
| Manage a Supervision and Delius (MAS) | Name, CRN, date of birth, managed by, NDelius risk flags | `ROLE_PROBATION_API__MANAGE_A_SUPERVISION__CASE_DETAIL` | The header can't be built |
| Tier | Tier | `ROLE_HMPPS_TIER` | The tier shows as unavailable |
| Supervision Package | Status tag (fallback) | `ROLE_PROBATION_API__SUPERVISION_PACKAGE__READ` (to confirm; MPoP's client also has `ROLE_MPOP__FRONTEND_RO`) | The status may be missing, with "Status information is currently unavailable." |
| Prisoner Search | Status tag | `ROLE_PRISONER_SEARCH` (to confirm; MPoP's client also has `ROLE_VIEW_PRISONER_DATA`) | The status comes from the Supervision Package only |
| Core Person Record | Prison photo | `ROLE_CORE_PERSON_RECORD_API__RO` | No prison photo, with "Photo is currently unavailable." |
| eSupervision | Online check-in photo | `ROLE_ESUPERVISION__ESUPERVISION_UI` | The API returns 403 and the header falls back to the prison photo |
| ARNS (optional) | ROSH, combined serious reoffending predictor and RSR badges | `ROLE_ARNS__MANAGE_PEOPLE_ON_PROBATION__RO` (to confirm; MPoP's client also has `ROLE_OFFENDER_RISK_RO`) | No ARNS badges, with "Risk information from the ARNS service is currently unavailable." |

You only need the roles for the parts of the header you use. For example, the banner on its own doesn't need ARNS.

To request a role for your client: _[add the process here, for example who to contact or which request form to use]_

### 5. Allow the check-in photo in your CSP

Online check-in photos are served from S3, so add this to your `img-src`:

```ts
imgSrc: ["'self'", 'data:', 'https://*.s3.eu-west-2.amazonaws.com/']
```

### 6. Add the prison photo route

The banner loads prison photos from your service at `/person-photo/{noms}`. The library streams the image:

```ts
import { PERSON_PHOTO_PATH } from '@ministryofjustice/hmpps-mpop-frontend-components-lib'

router.get(PERSON_PHOTO_PATH, async (req, res) => {
  const token = await hmppsAuthClient.getToken(res.locals.user.username)
  await mpopComponents.sendPersonPhoto(token, req.params.nomsNumber, res)
})
```

### 7. Get the header data

Use middleware on your person routes to fetch the data and put it on `res.locals`. Each call handles its own errors, so a failing API never stops the page from loading:

```ts
import { toPersonRiskDetails, tierUrlV3 } from '@ministryofjustice/hmpps-mpop-frontend-components-lib'

const token = await hmppsAuthClient.getToken(username)

const { personalDetails } = await mpopComponents.getPersonalDetails(token, crn)
const { calculation } = await mpopComponents.getTierDetails(token, crn)
const { professionalContact } = await mpopComponents.getContacts(token, crn)
const { personRiskFlags } = await mpopComponents.getPersonRiskFlags(token, crn)
const { riskBadgeData } = toPersonRiskDetails(personRiskFlags)

const { supervisionPackage, unavailable } = await mpopComponents.getSupervisionPackageContext(token, crn)
const { personStatusTag, statusUnavailable } = await mpopComponents.getPersonHeaderStatus(token, {
  personalDetails,
  supervisionPackage,
  supervisionPackageUnavailable: unavailable,
})
const { photo, photoUnavailable } = await mpopComponents.getPersonHeaderPhoto(token, {
  crn,
  noms: personalDetails.noms,
})
```

Notes:

- **Status:** pass your own personal details to `getPersonHeaderStatus` if you want the "Deceased" status from the date of death, which the MAS summary doesn't include.
- **ARNS risk data:** use `ArnsComponents.getRiskData` from the ARNS library. Set `arnsUnavailable` when it fails.
- **Caching:** cache the personal details, contacts and risk flags in the session if you need to.
  - The online check-in photo link expires, so look it up on every request.
  - You can cache the prison photo check. Pass it back to `getPersonHeaderPhoto` as `hasPrisonPhoto`, and store the `hasPrisonPhoto` it returns.

### 8. Render the header

In your page layout:

```njk
{% from "mpop/components/person-header/macro.njk" import personHeader %}

{{ personHeader(toPersonHeaderParams({
    crn: crn,
    name: personalDetails.name,
    dateOfBirth: personalDetails.dateOfBirth,
    tier: calculation,
    tierUrl: tierServiceUrl,
    professionalContact: professionalContact,
    riskBadgeData: riskBadgeData,
    personStatusTag: personStatusTag,
    photo: photo,
    riskData: riskData,
    roshLevel: roshLevel,
    collapsibleRiskFlags: false,
    errors: {
        arnsUnavailable: arnsUnavailable,
        photoUnavailable: photoUnavailable,
        statusUnavailable: statusUnavailable
    }
})) }}
```

`toPersonHeaderParams` turns this data into the params the header needs. It formats the name and tier and works out "Managed by". The header formats the date of birth itself.

#### Options in the example

| Option | What it does |
| --- | --- |
| `crn` | The person's CRN. It's shown in the banner and used to build the default "Managed by" and risk flag links. Required. |
| `name` | `{ forename, surname }`, for example from `getPersonalDetails`. It's shown as the heading, and in the photo's alt text. Required. |
| `dateOfBirth` | ISO date, for example `1995-11-18`. It's shown as "18 November 1995". |
| `tier` | The tier `calculation` from `getTierDetails`. `tierScore` is shown, for example "B2". `provisional: true` adds "(provisional)". |
| `tierUrl` | The Tier service's base URL. The tier links to its history at `{tierUrl}/v3/case/{crn}`. |
| `professionalContact` | The result of `getContacts`. "Managed by" shows the responsible officer's name and probation delivery unit. If there's no community offender manager, it shows the prison offender manager instead. Otherwise it shows "Unallocated", or "No data available" when this is `null`, for example when the call failed. |
| `riskBadgeData` | NDelius risk flags as badges, from `toPersonRiskDetails(personRiskFlags)`. A "+N active risk flags" link is added when there are more. |
| `personStatusTag` | The status tag shown next to the name, from `getPersonHeaderStatus`, for example "In custody". Nothing is shown when it's empty. |
| `photo` | The photo URL from `getPersonHeaderPhoto`: the online check-in photo or the prison photo route. Nothing is shown when it's empty. |
| `riskData` | ARNS risk data from `ArnsComponents.getRiskData`. It's used for the combined serious reoffending predictor and RSR badges, and for the ROSH badge's label. |
| `roshLevel` | The ROSH level for the Risk of serious harm badge, for example `HIGH` or `VERY_HIGH`. Pass `toRoshWidget(roshSummary).overallRisk` for ARNS, or the NDelius ROSH level with `useNDeliusRosh: true`. `NOT_FOUND` or empty shows no ROSH badge. |
| `collapsibleRiskFlags` | `true` adds a hide/show toggle for the NDelius risk flags, for transactional journeys such as adding a contact. Needs `mpopFrontend.initAll()`. Defaults to `false`. |
| `errors` | Shows the "There is a problem" alert above the header. Takes `arnsUnavailable`, `photoUnavailable`, `statusUnavailable` and, on an overview page, `throughcareUnavailable` (`'some'` or `'all'`). Nothing is shown when they're all false. |

#### Other options

| Option | What it does |
| --- | --- |
| `historyHref` | Sets the tier link directly, instead of building it from `tierUrl`. |
| `managedByHref` | The "Managed by" link goes to `/case/{crn}/personal-details/staff-contacts` by default. Point it at MPoP if your service doesn't have that page. |
| `riskHrefBase` | The risk flag links go to `/case/{crn}/risk` by default. Change this the same way. |
| `riskFlags` | The NDelius risk flags themselves, instead of `riskBadgeData`. The badges are then built for you. |
| `useNDeliusRosh` | Set it to `true` when `roshLevel` comes from NDelius rather than ARNS. The ROSH badge then shows even when the combined predictor is not applicable. |
| `riskBadges` | Your own pre-rendered risk badge HTML, used instead of `riskData` and `roshLevel`. |
| `showRisks` | Set it to `false` to show only the banner, without the grey risk section. |

### 9. Check it

- **Everything working:** the header shows the photo, status, tier, managed by and risk badges, with no alert.
- **APIs failing:** point the eSupervision, Core Person Record, Supervision Package and Prisoner Search URLs at a closed port, for example `http://localhost:1`. The page should still load, and the alert should list each missing item.

## Using only the banner

If your service only needs the blue banner, without the grey risks section, follow the steps above and pass `showRisks: false`. The error alert still shows when something fails.

```njk
{% from "mpop/components/person-header/macro.njk" import personHeader %}

{{ personHeader(toPersonHeaderParams({
    crn: crn,
    name: personalDetails.name,
    dateOfBirth: personalDetails.dateOfBirth,
    tier: calculation,
    tierUrl: tierServiceUrl,
    professionalContact: professionalContact,
    personStatusTag: personStatusTag,
    photo: photo,
    showRisks: false,
    errors: {
        photoUnavailable: photoUnavailable,
        statusUnavailable: statusUnavailable
    }
})) }}
```

You can also render the banner and the errors separately with the `personHeaderBanner` and `personHeaderErrors` macros. This gives the same result.

### What you can skip

- **The ARNS library:** you don't need to install `@ministryofjustice/hmpps-arns-frontend-components-lib`, or add it to your Nunjucks paths and SCSS.
- **The risk data:** you don't need to call `getPersonRiskFlags`, `toPersonRiskDetails` or `ArnsComponents.getRiskData`.
- **The risk options:** you don't need `riskBadgeData`, `riskData`, `roshLevel`, `useNDeliusRosh`, `riskHrefBase` or `collapsibleRiskFlags`.
- **The scripts:** you don't need `mpopFrontend.initAll()`. It's only used by the risk flags hide/show toggle.

### Dropping parts of the banner

| To leave out | Remove | You can then also skip |
| --- | --- | --- |
| The photo | `photo` and `photoUnavailable` | the prison photo route (step 6), the CSP entry (step 5), `getPersonHeaderPhoto`, and the Core Person Record and eSupervision API configs |
| The status tag | `personStatusTag` and `statusUnavailable` | `getSupervisionPackageContext`, `getPersonHeaderStatus`, and the Supervision Package and Prisoner Search API configs |

## More information

- Library README: full parameter reference and examples. In the repository, run `npm run preview` to see every state of the header.
- Example services:
  - `hmpps-manage-people-on-probation-ui`: `server/views/partials/pop-header.njk` and `server/middleware/getPersonalDetails.ts`
  - `hmpps-probation-supervision-contacts-ui`: the same files
