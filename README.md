# Veyra fashion storefront

A Next.js fashion store demo with a seasonal campaign, filterable catalog, shoppable lookbook, shopping bag, enquiry form, and admin panel. Prices are illustrative USD amounts. The bag leads to a product enquiry. The app does not collect payments or reserve inventory.

## Run locally

From the directory containing this file, install dependencies with `npm ci` and start the site with `npm run dev`. Open the URL printed by Next.js. Use `/admin` for catalog management and the enquiry inbox, and `/contact` for the contact form.

To present the sample store at any time, run `npm run dev:demo`. This starts a local demo session with browser-only data, including when the Supabase project is still being set up.

On a fresh checkout copy `.env.example` to `.env`. The template contains:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

With both values blank, the shop uses eight sample products. The preview admin can add or edit products, upload an image, change size-level stock and publish or unpublish pieces. Preview changes and sample enquiries are held only in that browser's local storage. Use invented details to demonstrate the inbox.

## Customer accounts

Use `/account` for email sign-up, sign-in, password recovery and private enquiry history. In Supabase Authentication, enable email sign-ups, set the Site URL to your storefront origin and allow the exact `/account` redirect URLs for local development and production (for example, `http://localhost:3000/account`). Configure SMTP for customer email delivery. The browser-only demo supports guest shopping without storing passwords.

Guests can browse, build a bag, and send general or sizing questions. Product enquiries require a signed-in account. The browser-only preview cannot submit product enquiries. Only enquiries submitted while signed in appear on that account. Existing guest records remain unassigned. Customer registration never grants staff membership.

Customers can edit their display username, email and password in Account settings. Usernames are non-unique profile labels. Sign in with email or Google. Customers can cancel pending enquiries or individual product lines before staff complete them. Completing an enquiry marks it accepted and deducts stock for the remaining pieces.

Archive closed enquiries in the admin inbox to keep them in Customers. The Delete button in Customers permanently removes a closed record from both account and admin history after confirmation.

### Google sign-in

Create a Web application OAuth client in Google Auth Platform. Add the local and production storefront origins as authorized JavaScript origins. Copy the callback URL from Supabase Authentication → Providers → Google into the Google client's authorized redirect URIs. Save the Google client ID and secret in the Supabase Google provider and enable it. Keep the secret out of the storefront and its environment files.

Allow the exact local and deployed storefront URLs ending in `/account` under Supabase Authentication → URL Configuration. Both account forms use the same Google OAuth flow. The button checks provider availability before redirecting.

## Connect Supabase

1. Create a Supabase project. Run [schema.sql](supabase/schema.sql) in its SQL Editor to install the catalog, enquiry inbox, staff membership table and policies, and the public product-image bucket. To start with the sample collection, run [seed.sql](supabase/seed.sql). Without the seed, the live catalog starts empty.
2. In Supabase Authentication, create a user for the store administrator and copy their user ID. Grant that account access in the SQL Editor:

   ```sql
   insert into public.store_admins (user_id)
   values ('REPLACE-WITH-THE-AUTH-USER-UUID')
   on conflict do nothing;
   ```

3. Fill the two values in `.env` with the project URL and publishable key, and restart Next.js. Use the publishable key intended for browser apps. Keep secret and service-role keys out of these variables.
4. Sign in at `/admin`. Add or edit a product, set stock per size, check **Published on the storefront**, and save it. Open the storefront to see the published result. Submit a sample enquiry at `/contact` and find it in the admin inbox.

Supabase row-level security controls live data access. Shoppers can read published products and submit enquiries. Staff members can manage products and images and read the inbox. Admin membership is assigned in the database. Live mode does not import any browser-only demo edits or enquiries. Product images in the bucket are public by design.

## Vercel

### Security checks

The demo saves real account and enquiry data. Use sample details for testing. Review Supabase Security Advisor after changes to authentication or database permissions.

If the advisor lists public execution of the event trigger function `public.rls_auto_enable()`, run [restrict-rls-helper.sql](supabase/restrict-rls-helper.sql) once in the Supabase SQL Editor. This removes the visitor and customer execution grants while leaving the event trigger enabled. Run the advisor again to confirm. Check leaked password protection in Supabase Auth if available on your plan.

### Deployment

Use two Vercel projects with the same Git repository, root folder and Supabase project. Keep the existing database. Skip setup SQL and seeding when deploying this configured project.

| Suggested project name | VEYRA_SITE | Home page | Other routes |
| --- | --- | --- | --- |
| veyra-fashions | store | Storefront | Products, contact and account. The old /admin link redirects home. |
| veyra-admin-site | admin | Staff sign-in and dashboard | Storefront routes redirect to staff home. |

The production domains are `veyra-fashions.vercel.app` for the shop and `veyra-admin-site.vercel.app` for staff.

Both forms use Supabase password sign-in without a CAPTCHA widget. In Supabase Authentication → Bot and Abuse Protection, leave CAPTCHA disabled for this configuration. Keep rate limits enabled. To enable CAPTCHA later, first integrate a supported widget and submit its token on both sites.

The app has no SMTP credentials. Existing confirmed accounts can sign in with passwords without sending email. Supabase handles confirmation, recovery and email changes. Leave custom SMTP off if you have no provider. The default email service is restricted to project team addresses.

Set the mode separately in **both** projects for Production and Preview. The Vercel default is `store`. Locally, leaving the mode unset keeps the shop at `/` and staff at `/admin`. The sites have separate login sessions. The admin project requires the same Supabase credentials as the store and checks staff membership in `store_admins`.

1. Include the app, components, lib, public, scripts, supabase, package lockfile and configuration files in Git. Keep `.env` private. The blank `.env.example` is safe to commit.
2. Import the repository twice in Vercel with the names and modes above. Select Next.js and set the root to the folder containing this package.json. Use `.` if fashion is the repository root or `fashion` if you pushed the parent directory. Use Node.js 24.x, npm and the default Next.js build and output settings.
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for Production and any connected Preview environment before building. Use the HTTPS project URL and the `sb_publishable_` key. Keep secret keys out of the frontend. Redeploy after changing values.
4. Once assigned, set the Supabase Auth Site URL to `https://veyra-fashions.vercel.app` and add `https://veyra-fashions.vercel.app/account` to Redirect URLs. If Vercel assigned a different shop domain, use it in both URLs. Retain localhost for development. Google uses the callback URL shown in Supabase's Google provider settings. The admin site uses password sign-in. Configure SMTP or a Send Email hook before testing email links outside the project team.
5. Test guest browsing, sign-up, Google sign-in, password reset, a test enquiry and cancellation, then check admin access with both a customer and a staff account. Use test data. Completing a product enquiry changes inventory.

For a browser-only storefront demo, explicitly set `VEYRA_BROWSER_DEMO=1` in the store project and leave both Supabase variables unset. Accounts and live product enquiries are unavailable. The admin build requires Supabase. Local development still supports `npm run dev:demo`.

## Design and placeholder photography

The editorial campaign takes direction from [Design Monks’ fashion collection](https://dribbble.com/shots/27621991-Fashion-eCommerce-Website-Product-Collection). The collection layout also draws on [Envato’s fashion landing-page reference](https://elements.envato.com/fashion-product-landing-page-GRP4EV9), [COS](https://www.cos.com/en-us), and [TOTEME](https://toteme.com/).

The Pexels placeholders are bundled in `public/` and can be replaced from the admin editor for individual products. The campaign and lookbook images are set in `components/home-store.tsx`.

| File | Photographer |
| --- | --- |
| coat.jpg | [João Vítor Heinrichs](https://www.pexels.com/photo/8223469/) |
| city.jpg | [Mert Coşkun](https://www.pexels.com/photo/33402318/) |
| blazer.jpg | [Mert Coşkun](https://www.pexels.com/photo/33402058/) |
| bag.jpg | [Merve Çetin](https://www.pexels.com/photo/20380733/) |
| portrait.jpg | [Achi Murusidze](https://www.pexels.com/photo/33242320/) |
| campaign.jpg | [Andrea Piacquadio](https://www.pexels.com/photo/894077/) |
| trench.jpg | [Oz Art](https://www.pexels.com/photo/12813760/) |
| leather.jpg | [Matheus Bertelli](https://www.pexels.com/photo/18999343/) |
| walk.jpg | [Vlada Karpovich](https://www.pexels.com/photo/9968479/) |
| silhouette.jpg | [Rio Kuncoro](https://www.pexels.com/photo/3035875/) |

Seasonal catalog photos from Unsplash are bundled for the demo.

- [rowan.jpg](https://images.unsplash.com/photo-1585487000160-6ebcfceb0d03?w=1000&q=85&fit=crop&fm=jpg)
- [cloud.jpg](https://images.unsplash.com/photo-1581044777550-4cfa60707c03?w=1000&q=85&fit=crop&fm=jpg)
- [pearl.jpg](https://images.unsplash.com/photo-1611085583191-a3b181a88401?w=1000&q=85&fit=crop&fm=jpg)
- [avenue.jpg](https://images.unsplash.com/photo-1539109136881-3be0616acf4b?w=1000&q=85&fit=crop&fm=jpg)
- [isla.jpg](https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?w=1000&q=85&fit=crop&fm=jpg)
- [moto.jpg](https://images.unsplash.com/photo-1551028719-00167b16eac5?w=1000&q=85&fit=crop&fm=jpg)
- [denim.jpg](https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=1000&q=85&fit=crop&fm=jpg)
- [dune.jpg](https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?w=1000&q=85&fit=crop&fm=jpg)
- [arc.jpg](https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=1000&q=85&fit=crop&fm=jpg)
- [tide.jpg](https://images.unsplash.com/photo-1539008835657-9e8e9680c956?w=1000&q=85&fit=crop&fm=jpg)
- [iris.jpg](https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=1000&q=85&fit=crop&fm=jpg)
- [bloom.jpg](https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=1000&q=85&fit=crop&fm=jpg)
