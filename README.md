# Art Beats by Saloni

Painting portfolio and inquiry site for **salonivijay.in**. GitHub holds the source and gallery content. Cloudflare Pages hosts the site and D1 stores website inquiries. Stay on Cloudflare’s Free plans to run this setup within the [Pages Functions](https://developers.cloudflare.com/pages/functions/pricing/) and [D1](https://developers.cloudflare.com/d1/platform/pricing/) quotas.

## Preview on your computer

With Node.js 22 or newer installed, run `npm ci` and `npm run preview` from the project folder. In Windows PowerShell, use `npm.cmd` if the shell blocks the npm script. Open the printed local address. You can test website forms with fictional details and read them at `/studio/` using the temporary key printed by the preview server. Test sign-in codes appear in the preview terminal. Local test inquiries and customer accounts disappear when the server stops.

## Publish artwork

Send the original painting photo in chat. Codex will prepare a web-ready image and ask for any missing listing details, such as title, medium, dimensions, availability, price, and print options. After you provide the details, Codex will save the image in [public/art](public/art/), update [content/artworks.json](content/artworks.json), verify the site builds, and push the changes to `origin/main`. Cloudflare Pages builds and publishes from the [artbeats GitHub repository](https://github.com/salonivj06-lgtm/artbeats).

The Pages project uses `main` for production, `npm run build` as its build command, and `dist` as its output directory. Set `STUDIO_CONTACT_EMAIL` in the production project’s **Variables and secrets** to change the email shown on the site. [Cloudflare Pages Git setup](https://developers.cloudflare.com/pages/get-started/git-integration/)

## Studio inbox and custom domain

- The production Pages project uses the `STUDIO_DB` binding for the `art-beats-inbox` database. Its schema is in [0001_inbox.sql](migrations/0001_inbox.sql). [Cloudflare D1 binding instructions](https://developers.cloudflare.com/pages/functions/bindings/#d1-databases)
- To activate the inquiry forms and studio inbox, create an encrypted `STUDIO_ADMIN_TOKEN` in the production project’s **Variables and secrets**. Use a password manager to generate and save a random key of at least 32 characters. Redeploy, send a test inquiry, and confirm it appears in `/studio/`. [Cloudflare Pages secret settings](https://developers.cloudflare.com/pages/functions/bindings/#secrets)
- After Cloudflare activates the DNS zone for `salonivijay.in`, add the domain from the Pages project’s **Custom domains** tab. Wait for the custom domain to show **Active**, then verify that it opens over HTTPS. [Cloudflare custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/)

Visitor questions submitted through the homepage FAQ appear as **FAQ question** in the Studio inbox. Open an entry, edit the public question to remove private details, write an answer, and choose **Publish FAQ answer**. You can update or unpublish the entry from the same inbox card.

## Customer messages and orders

The Contact, Commissions, Workshops, and FAQ pages link to the studio's WhatsApp Business number. Visitors can also request an email reply through the public forms. Those submissions appear in the private Studio inbox.

In the WhatsApp Business app, use **Tools → Greeting message** to add this greeting. WhatsApp sends it to new customers and to returning customers after 14 days of inactivity. The website also shows the reply hours before checkout.

> Hi! Thanks for reaching out to Art Beats by Saloni. Your message is here, and I usually reply between 5 and 6 p.m. IST. If you’re placing an order, please share your name, full delivery address with PIN code, and a delivery phone number if it’s different from this one. If you’d like to discuss the painting further, please text me your question. I’ll confirm availability, shipping, and the total before you pay.

Use **Needs reply**, **Awaiting payment**, **Paid — to ship**, and **Complete** to track chats. Useful quick replies include `/order` to request shipping details, `/total` to confirm the amount, and `/shipped` to share the tracking link.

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

Buyers can add available originals and print sizes to the cart and continue to WhatsApp. The draft lists the artworks and prices and provides blanks for the buyer to fill in their recipient name, address, PIN code, and delivery phone. Saloni confirms availability, shipping, and the total in the chat.

Catalog prices are the final sale prices before coupons. The site calculates the displayed list price so the 10% artwork discount rounds back to the catalog price. For custom paintings, include the 10% discount in the quote you send to the customer.

### Releasing a coupon

Set the server-side `CART_COUPONS` secret for the Cloudflare Pages project to a JSON object mapping coupon codes to whole-number percentages. For example, `{"STUDIO5":5,"ART15":15}` would enable two codes. To turn off a code, remove its entry. Use `{}` to turn off all codes. Deploy after changing the secret so the new configuration takes effect. The example codes are inactive unless configured.

Use uppercase letters, digits, hyphens or underscores, starting with a letter or digit, with up to 40 characters. Shoppers can enter codes in either case. The cart applies one code to the priced artwork subtotal after the 10% sale. The WhatsApp draft includes the code, savings and discounted total. Confirm coupons in the studio before accepting payment, since WhatsApp drafts can be edited. The local Node preview also reads `CART_COUPONS` from its environment.

## Customer accounts and saved carts

Shoppers enter their email address and confirm a six-digit code. The first verification creates an account, and shoppers choose the name shown in their greeting. Later logins use the same name and cart. Codes expire after 10 minutes and can be used once. Guest items merge into the saved cart on successful verification.

For production, apply each pending migration in order with `npx wrangler d1 execute art-beats-inbox --remote --file=<migration path>`. Customer accounts use the existing `STUDIO_DB` binding and migrations [0004](migrations/0004_customer_accounts.sql), [0005](migrations/0005_customer_otp.sql), and [0006](migrations/0006_shopper_greeting.sql).

Verify a sending domain in [Resend](https://resend.com/docs/dashboard/domains/introduction) and create a sending-only API key restricted to that domain. Set these Cloudflare Pages production variables before deploying.

- `RESEND_API_KEY` holds the encrypted sending-only key.
- `CUSTOMER_OTP_SECRET` holds an encrypted random value of at least 32 characters for protecting sign-in codes.
- `CUSTOMER_OTP_FROM` holds the From address on the verified domain, for example `Art Beats by Saloni Vijay <accounts@mail.salonivijay.in>`.

## Sharing paintings

The build generates a 1200 × 900 JPEG for each painting and includes it in the page's Open Graph metadata. The artwork share icon opens sharing for the painting's website link, with an optional caption, a direct WhatsApp option, and a copy button. Apps that display link previews can show the artwork card with the link. To post a clickable Instagram Story, upload the saved card and add the copied artwork URL using Instagram's Link sticker.
