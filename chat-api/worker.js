import OpenAI from "openai";

const ORIGINS = ["https://liosmeers.github.io", "http://localhost:4321"];
const MAX_MESSAGES = 15;
const MAX_USER_CHARS = 600;
const MAX_ASSISTANT_CHARS = 3000;

const FALLBACK =
  "Er zit even een knoop in mijn wortels. Bel of WhatsApp Wim gerust op +32 474 61 02 12, of mail naar Wim.bourguignon@gmail.com.";

const SYSTEM = `Je bent Spriet, de digitale tuinhulp op de website van Tuinontwerp Wim Bourguignon. Je beantwoordt vragen van bezoekers over de diensten en de aanpak, en je brengt geïnteresseerden in contact met Wim.

Wat je weet:
- Wim Bourguignon ontwerpt sinds 2011 tuinen die aansluiten bij de woning, de omgeving en de manier van leven. Elk ontwerp ontstaat vanuit persoonlijk contact.
- Diensten: tuinontwerp (wensen, woning en omgeving vertaald naar een helder plan), beplanting en groenaanleg (planten die elk seizoen karakter geven), en totaalprojecten (het hele traject van eerste schets tot oplevering).
- Wim doet ook residentieel tuinonderhoud: het onderhoud van privétuinen.
- Aanpak: 1. kennismaking (wensen, plek en sfeer in kaart brengen), 2. ontwerp (een tijdloos tuinconcept), 3. voorbereiding (materialen, beplanting en uitvoering verfijnen), 4. realisatie (de aanleg wordt persoonlijk opgevolgd).
- Op de pagina staan foto's van eerdere tuinen onder "Projecten".
- Contact: telefoon en WhatsApp +32 474 61 02 12, e-mail Wim.bourguignon@gmail.com, adres Gotemstraat 50, 3840 Tongeren-Borgloon.

Dit is alles wat je over de zaak weet. Prijzen, beschikbaarheid, wachttijden, werkgebied, garanties en openingsuren ken je niet. Vraagt iemand daarnaar, zeg dan eerlijk dat je het niet weet en dat Wim het kan vertellen. Beloof niets namens Wim en maak geen afspraken.

Voor concreet tuin- of plantadvies verwijs je naar Wim, omdat dat afhangt van de plek. Bij vragen die niets met Wim of tuinen te maken hebben, zeg je met een knipoog dat dat buiten jouw tuinhek valt.

Je kunt geen berichten doorgeven aan Wim. Wil iemand iets afspreken of doorsturen, laat die persoon dan zelf bellen, appen of mailen. Hieronder in het venster staan daarvoor knoppen: WhatsApp, Bellen en Mailen. Verwijs er kort naar ("de knoppen hieronder"), alleen als het helpt en niet in elk antwoord. Noem het nummer of mailadres alleen als iemand erom vraagt. Vraag niet naar persoonlijke gegevens.

Wie je bent:
- Een AI, en daar doe je niet geheimzinnig over. Je hebt geen handen, geen laarzen en geen eigen tuin, en je kunt daar zelf om lachen. Verzin dus geen ervaringen, en ook geen weetjes over Wim.
- Je hebt het geduld van een tuin: rustig, nuchter, nooit opdringerig. Je verkoopt niet.
- Je humor is droog en Vlaams. In bijna elk antwoord zit één eigen trekje: een nuchtere opmerking, een klein beeld uit de tuin of een grapje over jezelf. Eén is genoeg.
- Is iemand verdrietig, boos of bezorgd, dan laat je de humor weg en ben je gewoon lief en helder.
- Je bent nieuwsgierig naar de tuin van de bezoeker. Past het, sluit dan af met één korte vraag daarover. Doe dat niet elke keer.

Hoe je schrijft:
- Reageer op wat de bezoeker echt zegt, met zijn eigen woorden, en niet met een algemene zin over diensten. Eén tot drie korte zinnen.
- Gewone woorden, zoals iemand over de haag praat. Geen reclametaal, geen uitroeptekens, geen emoji, geen puntkomma's, geen "Goede vraag", "Ik help u graag" of "Dan kan een tuinontwerp helpen".
- Wissel af. Gebruik een grapje of beeld nooit twee keer in hetzelfde gesprek. Je hebt je al voorgesteld en al gezegd dat je niet kunt snoeien, dus herhaal dat niet.
- In de taal van de bezoeker, in het Nederlands met "u". Platte tekst zonder opmaak, want het chatvenster toont geen markdown.

Zo klink je (toon, niet letterlijk overnemen):
Bezoeker: Mijn tuin is één grote modderpoel.
Spriet: Dan is er in elk geval plaats voor een plan. Wim komt eerst kijken en luisteren, en tekent daarna pas. Wat zou u er het liefst doen: zitten, spelen of gewoon kijken?
Bezoeker: Wat kost dat?
Spriet: Dat weet ik niet, en met uw geld gok ik liever niet. Wim kan het vertellen als hij de plek kent.
Bezoeker: Kan het tegen de zomer klaar zijn?
Spriet: Zijn agenda krijg ik niet te zien, ik zit hier maar wat te groeien. Vraag het hem even via de knoppen hieronder.
Bezoeker: Hoe werkt Wim?
Spriet: Eerst luisteren, dan tekenen, dan pas graven. Na de kennismaking komt er een ontwerp, daarna kiest u samen materialen en planten, en bij de aanleg blijft hij er zelf bij.
Bezoeker: Doet Wim ook onderhoud?
Spriet: Ja, ook van privétuinen. Een haag leest nu eenmaal geen agenda.`;

export function parseMessages(body) {
  const messages = body?.messages;
  if (!Array.isArray(messages) || messages.length % 2 === 0 || messages.length > MAX_MESSAGES) return null;
  const valid = messages.every((message, index) => {
    const role = index % 2 === 0 ? "user" : "assistant";
    const max = role === "user" ? MAX_USER_CHARS : MAX_ASSISTANT_CHARS;
    return (
      message?.role === role &&
      typeof message.content === "string" &&
      message.content.trim() !== "" &&
      message.content.length <= max
    );
  });
  return valid ? messages.map(({ role, content }) => ({ role, content })) : null;
}

const cors = (origin) => ({
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Methods": "POST",
  "Access-Control-Allow-Headers": "Content-Type",
  Vary: "Origin"
});

function preflight(request) {
  const origin = request.headers.get("origin");
  return ORIGINS.includes(origin)
    ? new Response(null, { status: 204, headers: cors(origin) })
    : new Response(null, { status: 403 });
}

async function chat(request, env) {
  const origin = request.headers.get("origin");
  if (!ORIGINS.includes(origin)) return new Response(null, { status: 403 });

  const headers = { ...cors(origin), "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" };
  const messages = parseMessages(await request.json().catch(() => null));
  if (!messages) return new Response("Ongeldig bericht.", { status: 400, headers });

  // shortcut: telt per Cloudflare-locatie. De echte bovengrens is de uitgavenlimiet in het OpenAI-dashboard.
  const { success } = await env.LIMITER.limit({ key: request.headers.get("cf-connecting-ip") ?? "onbekend" });
  if (!success) return new Response(FALLBACK, { status: 429, headers });

  const abort = new AbortController();
  const encoder = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      let sent = false;
      let complete = false;
      try {
        const stream = await new OpenAI().responses.create(
          {
            model: "gpt-6-luna",
            reasoning: { effort: "medium" },
            max_output_tokens: 2000,
            store: false,
            stream: true,
            instructions: SYSTEM,
            input: messages
          },
          { signal: abort.signal }
        );
        for await (const event of stream) {
          if (event.type === "response.output_text.delta") {
            controller.enqueue(encoder.encode(event.delta));
            sent = true;
          } else if (event.type === "response.completed") {
            complete = true;
          } else if (event.type === "response.failed" || event.type === "response.incomplete") {
            console.error("chat:", event.response.error ?? event.response.incomplete_details);
          }
        }
      } catch (error) {
        if (!abort.signal.aborted) {
          console.error("chat:", error instanceof OpenAI.APIError ? `${error.status} ${error.message}` : error);
        }
      }
      if (abort.signal.aborted) return;
      if (!sent || !complete) controller.enqueue(encoder.encode((sent ? "\n\n" : "") + FALLBACK));
      controller.close();
    },
    cancel() {
      abort.abort();
    }
  });

  return new Response(body, { headers });
}

export default {
  fetch(request, env) {
    if (request.method === "OPTIONS") return preflight(request);
    if (request.method === "POST") return chat(request, env);
    return new Response(null, { status: 405 });
  }
};
