export const dynamic = "force-dynamic";

import { stripe } from "@/lib/stripe";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

// Funzione per inviare la notifica a Telegram
async function sendTelegramNotification(orderData: any) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) return;

  const itemsList =
    orderData.items && orderData.items.length > 0
      ? orderData.items
          .map((item: any) => `📦 ${item.quantity}x *${item.name}*`)
          .join("\n")
      : "Dettagli prodotti non disponibili";

  const message =
    `🍾 *NUOVO ORDINE PETTI BEVERAGE*\n` +
    `────────────────────\n` +
    `👤 *Cliente:* ${orderData.name}\n` +
    `💰 *Totale:* €${orderData.amount.toFixed(2)}\n` +
    `📧 *Email:* ${orderData.email}\n` +
    `📍 *Indirizzo di Spedizione:*\n${orderData.address || "Non fornito"}\n\n` +
    `🛒 *PRODOTTI ACQUISTATI:*\n${itemsList}\n` +
    `────────────────────\n` +
    `✅ _Ordine confermato e pagato_`;

  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: "Markdown",
      }),
    });
  } catch (err) {
    console.error("Errore invio Telegram:", err);
  }
}

export async function POST(req: Request) {
  const body = await req.text();
  const signature = (await headers()).get("Stripe-Signature") as string;
  let event;

  // 1. Validazione dell'evento Stripe
  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!,
    );
  } catch (err: any) {
    console.error(`Webhook Signature Error: ${err.message}`);
    return new NextResponse(`Webhook Error: ${err.message}`, { status: 400 });
  }

  // 2. Gestione dell'evento di pagamento completato
  if (event.type === "checkout.session.completed") {
    const session = event.data.object as any;

    const shipping =
      session.shipping_details ||
      session.collected_information?.shipping_details;

    // Fallback sull'indirizzo del cliente se i precedenti mancano
    const addressObj = shipping?.address || session.customer_details?.address;

    // Oggetto completo per il campo JSONB shipping_address
    const fullShippingAddress = addressObj
      ? {
          name: shipping?.name || session.customer_details?.name || "Cliente",
          line1: addressObj.line1 || null,
          line2: addressObj.line2 || null,
          city: addressObj.city || null,
          state: addressObj.state || null,
          postal_code: addressObj.postal_code || null,
          country: addressObj.country || null,
        }
      : null;

    // Stringa formattata per la leggibilità su Telegram
    const telegramAddress = fullShippingAddress
      ? `${fullShippingAddress.name}\n${fullShippingAddress.line1}${fullShippingAddress.line2 ? " " + fullShippingAddress.line2 : ""}\n${fullShippingAddress.postal_code} ${fullShippingAddress.city} (${fullShippingAddress.state})`
      : "Indirizzo non fornito";

    const customerEmail = session.customer_details?.email;
    const amount = session.amount_total / 100;

    // Parsing sicuro dei metadati del carrello
    let cartItems = [];
    try {
      cartItems = JSON.parse(session.metadata?.cartItems || "[]");
    } catch (e) {
      console.error("Errore parsing cartItems:", e);
    }

    // Salvataggio nel database. Stripe può reinviare lo stesso evento:
    // grazie al vincolo unique su stripe_session_id l'ordine si salva una volta sola.
    let nuovo: boolean;
    try {
      const inseriti = await sql`
        insert into orders ${sql({
          stripe_session_id: session.id,
          customer_email: customerEmail,
          customer_name: shipping?.name || session.customer_details?.name || "Cliente",
          shipping_address: fullShippingAddress ? sql.json(fullShippingAddress) : null,
          items: sql.json(cartItems),
          total_amount: amount,
          currency: session.currency?.toUpperCase() || "EUR",
          status: "PAID",
        })}
        on conflict (stripe_session_id) do nothing
        returning id
      `;
      nuovo = inseriti.length > 0;
    } catch (error) {
      console.error("Errore salvataggio ordine:", (error as Error).message);
      // Rispondiamo 500 così Stripe riproverà l'invio tra poco
      return new NextResponse("Errore Database", { status: 500 });
    }

    // Notifica solo al primo salvataggio, non sui reinvii di Stripe
    if (nuovo) {
      await sendTelegramNotification({
        name: fullShippingAddress?.name || session.customer_details?.name || "Cliente",
        amount: amount,
        email: customerEmail,
        address: telegramAddress,
        items: cartItems,
      });
    }
    return new NextResponse("Successo", { status: 200 });
  }

  // 3. Risposta di default per eventi che non ci interessano (es. session.expired)
  return new NextResponse("Evento ricevuto", { status: 200 });
}
