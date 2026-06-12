import { getStore } from "@netlify/blobs";

const STORE_NAME = "client-manager";
const CLIENTS_KEY = "clients";

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store"
    }
  });
}

function normalizeClient(client) {
  return {
    id: String(client.id || crypto.randomUUID()),
    name: String(client.name || "").trim(),
    price: Number(client.price || 0),
    date: String(client.date || ""),
    shootCount: Number(client.shootCount || 0),
    videoCount: Number(client.videoCount || 0),
    status: String(client.status || "未拍摄"),
    paid: Boolean(client.paid)
  };
}

async function readClients(store) {
  const clients = await store.get(CLIENTS_KEY, { type: "json" });
  return Array.isArray(clients) ? clients : [];
}

async function writeClients(store, clients) {
  await store.setJSON(CLIENTS_KEY, clients);
}

export default async function handler(request) {
  const store = getStore(STORE_NAME);

  if (request.method === "GET") {
    return json({ clients: await readClients(store) });
  }

  if (request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    const incoming = normalizeClient(body.client || {});

    if (!incoming.name || !incoming.date) {
      return json({ error: "客户名称和拍摄日期不能为空。" }, 400);
    }

    const clients = await readClients(store);
    const index = clients.findIndex((client) => client.id === incoming.id);

    if (index >= 0) {
      clients[index] = incoming;
    } else {
      clients.unshift(incoming);
    }

    await writeClients(store, clients);
    return json({ client: incoming, clients });
  }

  if (request.method === "PUT") {
    const body = await request.json().catch(() => ({}));
    const incoming = Array.isArray(body.clients) ? body.clients.map(normalizeClient) : [];
    const existing = await readClients(store);
    const merged = [...existing];

    for (const client of incoming) {
      const index = merged.findIndex((item) => item.id === client.id);
      if (index >= 0) {
        merged[index] = client;
      } else {
        merged.unshift(client);
      }
    }

    await writeClients(store, merged);
    return json({ clients: merged });
  }

  if (request.method === "DELETE") {
    const body = await request.json().catch(() => ({}));
    const id = String(body.id || "");
    const clients = (await readClients(store)).filter((client) => client.id !== id);
    await writeClients(store, clients);
    return json({ clients });
  }

  return json({ error: "Method not allowed" }, 405);
}

export const config = {
  path: "/api/clients"
};
