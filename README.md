# Art Beats by Saloni

Painting portfolio and inquiry site for **salonivijay.in**. GitHub holds the source and gallery content. Cloudflare Pages hosts the site and D1 stores website inquiries. Stay on Cloudflare’s Free plans to run this setup within the [Pages Functions](https://developers.cloudflare.com/pages/functions/pricing/) and [D1](https://developers.cloudflare.com/d1/platform/pricing/) quotas.

## Preview on your computer

With Node.js 22 or newer installed, run `npm run preview` from the project folder. In Windows PowerShell, use `npm.cmd run preview` if the shell blocks the npm script. Open the printed local address. You can test website forms with fictional details and read them at `/studio/` using the temporary key printed by the preview server. Local test inquiries disappear when the server stops.

## Launch under your accounts

1. Use the [artbeats GitHub repository](https://github.com/salonivj06-lgtm/artbeats) under Saloni’s account. If using a different repository, push this project to it from the project folder first.
2. In the [Cloudflare dashboard](https://dash.cloudflare.com/), open **Workers & Pages** and import the GitHub repository as a **Pages** project. Approve access to this repository when GitHub prompts. Select `main` as the production branch (or the branch containing the source), **None** as the framework preset, `npm run build` as the build command, and `dist` as the output directory. Leave the root directory at the repository root. Set the build variable `STUDIO_CONTACT_EMAIL` to the email you want displayed on the public site. Add the build variable `NODE_VERSION` with value `22` if needed. Deploy. Future commits to the production branch publish updates. [Cloudflare Pages Git setup](https://developers.cloudflare.com/pages/get-started/git-integration/)
3. In Cloudflare, create a D1 database called `art-beats-inbox`. Open its **Console** and run the complete SQL in [0001_inbox.sql](migrations/0001_inbox.sql). In the Pages project’s production **Settings → Bindings**, add a D1 database binding named `STUDIO_DB` and select that database. [Cloudflare D1 binding instructions](https://developers.cloudflare.com/pages/functions/bindings/#d1-databases)
4. Under the production project’s **Settings → Variables and Secrets**, create an encrypted secret named `STUDIO_ADMIN_TOKEN`. Use a password manager to generate and save a random key of at least 32 characters. Redeploy after adding the binding and secret. Open `/studio/` with the saved key to read inquiries, mark them read, and reply through your email app. Messages stay in the owner’s inbox. [Cloudflare Pages secret settings](https://developers.cloudflare.com/pages/functions/bindings/#secrets)
5. In the Pages project’s **Custom domains** tab, add `salonivijay.in`. For this root domain, Cloudflare requires the domain to be in your Cloudflare account and its nameservers set to the values Cloudflare assigns. If the domain currently handles email or another site, check that its existing DNS records are present in Cloudflare before switching nameservers. Wait for the custom domain to show **Active**. [Cloudflare custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/)
6. Send a test website inquiry, confirm it appears at `/studio/`, and try the WhatsApp button. The buyer’s payment and delivery arrangements happen in the WhatsApp conversation.

## Update your paintings on GitHub

Upload a photo to [public/art](public/art/) with **Add file → Upload files**. Then open [content/artworks.json](content/artworks.json), choose the pencil to edit, and add one object inside the list. You can copy this example and replace its values. The filename in `image` must match the uploaded filename exactly. Separate each object with a comma.

```json
{
  "id": "my-painting",
  "title": "My Painting",
  "category": "Botanical",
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
- The first original in the list is featured on the homepage. Set `previewArt` to `false` in [content/studio.json](content/studio.json) to hide all illustrative artwork. You can set it back to `true` while previewing the sample designs.
- Choose **Commit changes** to publish through the linked Cloudflare project. Make sure the photo is uploaded before committing its listing.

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

## WhatsApp greeting

An available painting’s checkout opens WhatsApp for **+91 82909 44789** with the painting title, price if listed, and link already in the message box. The buyer taps **Send**. No website payment service is required.

In WhatsApp Business, go to **Tools → Greeting message** to enable an automatic reply for first-time contacts and returning contacts after the app’s inactivity period. For example, “Hi, thanks for contacting Art Beats by Saloni. If you’re interested in a painting, please share its title. I’ll confirm availability and help with delivery and payment.” [Click to chat](https://faq.whatsapp.com/5913398998672934/), [WhatsApp Business greeting messages](https://faq.whatsapp.com/501866148528310/)
