"use client";

import { useEffect, useState, useCallback } from "react";
import { aggiornaStatoOrdine, listaOrdini } from "@/app/action/orders-action";

// Senza il realtime di Supabase la lista si aggiorna ricaricandola a intervalli.
const INTERVALLO_MS = 20_000;

export function useOrders() {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchOrders = useCallback(async () => {
    try {
      setOrders(await listaOrdini());
    } catch (err) {
      console.error("Errore fetch:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const updateOrderStatus = async (id: string, newStatus: string) => {
    const { error } = await aggiornaStatoOrdine(id, newStatus);
    if (!error) {
      setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, status: newStatus } : o)));
    }
    return { error };
  };

  useEffect(() => {
    fetchOrders();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") fetchOrders();
    }, INTERVALLO_MS);
    return () => clearInterval(timer);
  }, [fetchOrders]);

  return { orders, loading, updateOrderStatus };
}
