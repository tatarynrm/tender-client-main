import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import api from "@/shared/api/instance.api";

export interface TenderCarCountPayload {
  id_tender: number;
  // Дельта: на скільки авто додати / відняти
  car_count: number;
}

type CarAction = "add" | "cancel";

// Додати / відняти авто в тендері (процедури tender_car_add / tender_car_cancel).
// Решта клієнтів отримують оновлення через сокет tender_status_updated.
export const useTenderCarCount = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      action,
      payload,
    }: {
      action: CarAction;
      payload: TenderCarCountPayload;
    }) => {
      const url = action === "add" ? "/tender/car-add" : "/tender/car-cancel";
      const response = await api.post(url, payload);
      return response.data;
    },
    onSuccess: (_data, { action }) => {
      toast.success(action === "add" ? "Авто додано" : "Авто знято");
      queryClient.invalidateQueries({ queryKey: ["tenders"] });
    },
    onError: (error: any) => {
      console.error("Помилка зміни кількості авто:", error);
      toast.error(
        error?.response?.data?.message || "Не вдалося змінити кількість авто.",
      );
    },
  });
};
