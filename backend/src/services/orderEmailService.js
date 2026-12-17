const nodemailer = require("nodemailer");

const smtpPort = Number(process.env.SMTP_PORT || 1025);
const smtpAuth =
  process.env.SMTP_USER && process.env.SMTP_PASS
    ? {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      }
    : undefined;

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "127.0.0.1",
  port: smtpPort,
  secure: process.env.SMTP_SECURE === "true",
  ...(smtpAuth ? { auth: smtpAuth } : {}),
});

function formatUsd(cents) {
  return (cents / 100).toFixed(2);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character];
  });
}

async function sendOrderConfirmation(order) {
  const itemsText = order.items
    .map(
      (item) =>
        `${item.name} x ${item.quantity} - $${formatUsd(item.price * item.quantity)}`,
    )
    .join("\n");
  const itemsHtml = order.items
    .map(
      (item) =>
        `<tr>
          <td style="padding:14px 12px;border-bottom:1px solid #e5e7eb;color:#1f2937;font-size:14px;">${escapeHtml(item.name)}</td>
          <td style="padding:14px 12px;border-bottom:1px solid #e5e7eb;color:#4b5563;font-size:14px;text-align:center;">${item.quantity}</td>
          <td style="padding:14px 12px;border-bottom:1px solid #e5e7eb;color:#1f2937;font-size:14px;text-align:right;white-space:nowrap;">$${formatUsd(item.price * item.quantity)}</td>
        </tr>`,
    )
    .join("");

  await transporter.sendMail({
    from: process.env.SMTP_FROM || "Store <store@localhost>",
    to: order.email,
    subject: `Thank you for your order #${order.id}`,
    text: [
      `Hello ${order.customerName},`,
      "",
      `Thank you for shopping with us! We received your order #${order.id}.`,
      "",
      "Order details:",
      itemsText,
      "",
      `Total: $${formatUsd(Number(order.totalPrice))}`,
      `Phone: ${order.phone}`,
      `Delivery address: ${order.address}`,
      ...(order.notes ? [`Customer notes: ${order.notes}`] : []),
      "",
      "We appreciate your order and will contact you about delivery.",
      "Thank you,",
      "Store",
    ].join("\n"),
    html: `<!doctype html>
      <html lang="en">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <title>Order confirmation</title>
        </head>
        <body style="margin:0;padding:0;background-color:#f3f4f6;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f3f4f6;padding:32px 12px;">
            <tr>
              <td align="center">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:620px;background-color:#ffffff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
                  <tr>
                    <td style="padding:28px 32px;background-color:#2563eb;color:#ffffff;">
                      <p style="margin:0 0 8px;font-size:13px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;">Store</p>
                      <h1 style="margin:0;font-size:25px;line-height:1.3;">Thank you for your order!</h1>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:28px 32px 12px;">
                      <p style="margin:0 0 12px;font-size:16px;line-height:1.6;">Hello ${escapeHtml(order.customerName)},</p>
                      <p style="margin:0;color:#4b5563;font-size:15px;line-height:1.6;">We’ve received your order <strong style="color:#111827;">#${order.id}</strong>. We appreciate you shopping with us and will contact you about delivery.</p>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:16px 32px 8px;">
                      <h2 style="margin:0;color:#111827;font-size:18px;">Order summary</h2>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:8px 32px 16px;">
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;">
                        <thead>
                          <tr style="background-color:#f9fafb;">
                            <th align="left" style="padding:11px 12px;color:#6b7280;font-size:12px;text-transform:uppercase;">Item</th>
                            <th align="center" style="padding:11px 12px;color:#6b7280;font-size:12px;text-transform:uppercase;">Qty</th>
                            <th align="right" style="padding:11px 12px;color:#6b7280;font-size:12px;text-transform:uppercase;">Price</th>
                          </tr>
                        </thead>
                        <tbody>${itemsHtml}</tbody>
                      </table>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:0 32px 20px;">
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#eff6ff;border-radius:8px;">
                        <tr>
                          <td style="padding:16px;color:#1e3a8a;font-size:16px;font-weight:bold;">Order total</td>
                          <td align="right" style="padding:16px;color:#1d4ed8;font-size:20px;font-weight:bold;white-space:nowrap;">$${formatUsd(Number(order.totalPrice))}</td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:0 32px 28px;">
                      <h2 style="margin:0 0 12px;color:#111827;font-size:16px;">Delivery information</h2>
                      <p style="margin:0 0 8px;color:#4b5563;font-size:14px;line-height:1.6;"><strong>Phone:</strong> ${escapeHtml(order.phone)}</p>
                      <p style="margin:0 0 8px;color:#4b5563;font-size:14px;line-height:1.6;"><strong>Address:</strong> ${escapeHtml(order.address)}</p>
                      ${order.notes ? `<p style="margin:0;color:#4b5563;font-size:14px;line-height:1.6;"><strong>Your notes:</strong> ${escapeHtml(order.notes)}</p>` : ""}
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:20px 32px;background-color:#f9fafb;border-top:1px solid #e5e7eb;color:#6b7280;font-size:13px;line-height:1.6;">
                      Thank you for choosing Store. We’re happy to help with your order.
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
      </html>`,
  });
}

async function sendUnfulfillableOrderEmail(order) {
  const unavailableItems = order.unfulfillableItems
    .map((item) => `${item.name} x ${item.quantity}`)
    .join("\n");
  const refundMessage =
    order.refundStatus === "refunded"
      ? "A refund has been issued to your original payment method. Your bank may take several days to post it."
      : "We are arranging a refund to your original payment method. Our team will follow up if we need anything from you.";

  await transporter.sendMail({
    from: process.env.SMTP_FROM || "Store <store@localhost>",
    to: order.email,
    subject: `Important update about order #${order.id}`,
    text: [
      `Hello ${order.customerName},`,
      "",
      `Your payment for order #${order.id} was captured, but we could not fulfill the following item(s) because stock is unavailable:`,
      unavailableItems,
      "",
      refundMessage,
      "",
      "We apologize for the inconvenience.",
      "Store",
    ].join("\n"),
    html: `<!doctype html>
      <html lang="en">
        <head><meta charset="utf-8"><title>Order update</title></head>
        <body style="font-family:Arial,Helvetica,sans-serif;color:#1f2937;line-height:1.6;">
          <h1>Important update about order #${order.id}</h1>
          <p>Hello ${escapeHtml(order.customerName)},</p>
          <p>Your payment was captured, but we could not fulfill these item(s) because stock is unavailable:</p>
          <ul>${order.unfulfillableItems
            .map(
              (item) =>
                `<li>${escapeHtml(item.name)} × ${item.quantity}</li>`,
            )
            .join("")}</ul>
          <p>${escapeHtml(refundMessage)}</p>
          <p>We apologize for the inconvenience.</p>
        </body>
      </html>`,
  });
}

module.exports = { sendOrderConfirmation, sendUnfulfillableOrderEmail };
