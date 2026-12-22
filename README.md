# Art Beats by Saloni

Painting portfolio and inquiry site for **salonivijay.in**. GitHub holds the source and gallery content. Cloudflare Pages hosts the site and D1 stores website inquiries. Stay on Cloudflare’s Free plans to run this setup within the [Pages Functions](https://developers.cloudflare.com/pages/functions/pricing/) and [D1](https://developers.cloudflare.com/d1/platform/pricing/) quotas.

## Preview on your computer

With Node.js 22 or newer installed, run `npm run preview` from the project folder. In Windows PowerShell, use `npm.cmd run preview` if the shell blocks the npm script. Open the printed local address. You can test website forms with fictional details and read them at `/studio/` using the temporary key printed by the preview server. Local test inquiries disappear when the server stops.

## Publish artwork

Send the original painting photo in chat. Codex will prepare a web-ready image and ask for any missing listing details, such as title, medium, dimensions, availability, price, and print options. After you provide the details, Codex will save the image in [public/art](public/art/), update [content/artworks.json](content/artworks.json), verify the site builds, and push the changes to `origin/main`. Cloudflare Pages builds and publishes from the [artbeats GitHub repository](https://github.com/salonivj06-lgtm/artbeats).

The Pages project uses `main` for production, `npm run build` as its build command, and `dist` as its output directory. Set `STUDIO_CONTACT_EMAIL` in the production project’s **Variables and secrets** to change the email shown on the site. [Cloudflare Pages Git setup](https://developers.cloudflare.com/pages/get-started/git-integration/)

## Studio inbox and custom domain

- The production Pages project uses the `STUDIO_DB` binding for the `art-beats-inbox` database. Its schema is in [0001_inbox.sql](migrations/0001_inbox.sql). [Cloudflare D1 binding instructions](https://developers.cloudflare.com/pages/functions/bindings/#d1-databases)
- To activate the inquiry forms and studio inbox, create an encrypted `STUDIO_ADMIN_TOKEN` in the production project’s **Variables and secrets**. Use a password manager to generate and save a random key of at least 32 characters. Redeploy, send a test inquiry, and confirm it appears in `/studio/`. [Cloudflare Pages secret settings](https://developers.cloudflare.com/pages/functions/bindings/#secrets)
- After Cloudflare activates the DNS zone for `salonivijay.in`, add the domain from the Pages project’s **Custom domains** tab. Wait for the custom domain to show **Active**, then verify that it opens over HTTPS. [Cloudflare custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/)

Visitor questions submitted through the homepage FAQ appear as **FAQ question** in the Studio inbox. Open an entry, edit the public question to remove private details, write an answer, and choose **Publish FAQ answer**. You can update or unpublish the entry from the same inbox card.

## WhatsApp alerts and email replies

The site sends form inquiries to Saloni's existing WhatsApp Business number through a separate Twilio WhatsApp sender. Use **Reply** on a specific alert and type the answer. The site sends the answer to the visitor's email. An FAQ answer is also published if the visitor gave permission. Start a reply with `PRIVATE:` to email it only. The alert includes the question or an excerpt for longer messages. Buyers continue sending their cart messages directly to Saloni in WhatsApp.

To enable the workflow, apply [0003_phone_replies.sql](migrations/0003_phone_replies.sql) to the production D1 database. Onboard a dedicated [Twilio WhatsApp sender](https://www.twilio.com/docs/whatsapp/self-sign-up) and submit a template with three variables for the inquiry type, excerpt, and reply instructions. For example, use `Website inquiry ({{1}}): {{2}}. Use WhatsApp Reply on this message to answer. {{3}} Stay within the same message thread.` Configure the sender's incoming message webhook to POST to `https://salonivijay.in/api/whatsapp/reply`, with [webhook retries](https://www.twilio.com/docs/usage/webhooks/webhooks-connection-overrides) for transient errors.

Set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_INQUIRY_TEMPLATE` (the approved Content SID), `TWILIO_WHATSAPP_FROM`, and `STUDIO_WHATSAPP_TO` in production. Use the `whatsapp:+` address format for both phone numbers. For email, verify the sending domain in [Resend](https://resend.com/docs/dashboard/domains/introduction) and set `RESEND_API_KEY`, `STUDIO_REPLY_FROM`, and optionally `STUDIO_REPLY_TO`. Store the authentication token and API key as encrypted Cloudflare secrets.

To retry alerts when the provider is temporarily unavailable, set a separate random `PHONE_ALERT_RETRY_TOKEN` and schedule a POST to `https://salonivijay.in/api/whatsapp/retry` every few minutes with that token in the Bearer authorization header. Only inquiries accepted while phone alerts are configured enter this retry queue.

## Update your paintings on GitHub

Upload a photo to [public/art](public/art/) with **Add file → Upload files**. Then open [content/artworks.json](content/artworks.json), choose the pencil to edit, and add one object inside the list. You can copy this example and replace its values. The filename in `image` must match the uploaded filename exactly. Separate each object with a comma.

```json
{
  "id": "my-painting",
  "title": "My Painting",
  "category": "Floral",
  "medium": "Acrylic on canvas",
  "size": "40 × 50 cm",
  "price": 6500,
  "currency": "INR",
  "status": "available",
  "image": "/art/my-painting.webp",
  "alt": "Describe what a visitor can see in the painting",
  "description": "Describe the painting in your own words."
}
```

- Use a different lowercase `id` with hyphens for each painting. Keep it when editing an existing listing so its link stays the same.
- Set `status` to `available` to accept WhatsApp purchase inquiries, `reserved` while arranging a sale, or `sold` to keep a piece in your portfolio after sale.
- Set `price` to `null` to show **Price on request**.
- The first original in the list is featured on the homepage. Adding an original hides the illustrative paintings automatically.
- Choose **Commit changes** to publish through the linked Cloudflare project. Make sure the photo is uploaded before committing its listing.

## Offer prints of a painting

Upload the painting photo and add its original listing as described above. Use a consistent `category` such as Portrait, Landscape, Floral, or Abstract so the painting appears under the same filter in both sections.

In [content/artworks.json](content/artworks.json), add a `prints` array inside that painting’s entry. Each object sets the printed dimensions and the price in the painting’s `currency`, which defaults to INR. Replace these example sizes and prices with yours before publishing.

```json
"prints": [
  { "size": "8 × 10 in", "price": 750 },
  { "size": "12 × 16 in", "price": 1250 }
]
```

Add a comma after the field immediately before `prints` if you insert it at the end of the entry. The site reuses the original’s title, category, and photo. Each size can be added to the cart. The original can be sold while its prints remain available. Remove a size from the array to stop offering it, or remove the array to take the painting out of Prints.

## Announce a class or workshop

In [content/workshops.json](content/workshops.json), add an object like this. New events appear in the order they are listed. Remove completed events when you want to take them off the page.

```json
[
  {
    "title": "Introduction to Acrylics",
    "date": "Saturday, 23 January · 11:00 a.m. IST",
    "location": "Online",
    "description": "A beginner-friendly session on colour mixing and simple acrylic techniques."
  }
]
```

## Update the blog and email

Edit [content/blog.json](content/blog.json) to add or revise a post. Copy one existing post, choose a unique lowercase `id`, and enter the publication date as `YYYY-MM-DD`. The optional `coverArtwork` is an artwork ID from the gallery. Change the `STUDIO_CONTACT_EMAIL` build variable in Cloudflare and redeploy to update the contact page and footer. For a local preview, set the same environment variable in your terminal before running the preview command.

## WhatsApp checkout

Buyers can add available originals and print sizes to the cart and continue to WhatsApp. The checkout uses the latest catalog prices and availability. The buyer sends the message to arrange payment and delivery with the studio.
