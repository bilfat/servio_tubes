import type { AddressData } from "@/components/identity/AddressCascadingForm";

export type RegistrationFamily =
  | "SELECT"
  | "CUSTOMER"
  | "BUSINESS_SELECT"
  | "BUSINESS_FLOW";

export type BusinessType = "SERVICE_PROVIDER" | "MERCHANT" | "SUPPLIER";

export const EMPTY_ADDRESS: AddressData = {
  province_id: "",
  province_name: "",
  city_id: "",
  city_name: "",
  district_id: "",
  district_name: "",
  village_id: "",
  village_name: "",
  postal_code: "",
  street_address: "",
  rt_rw: "",
  landmark: "",
};

export const INPUT_FIELD_CLASS =
  "w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-base sm:text-sm text-neutral-dark placeholder:text-neutral-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-colors";

export const PRIMARY_BUTTON_CLASS =
  "min-h-[44px] py-2.5 px-4 rounded-lg bg-primary text-white font-semibold text-sm hover:bg-primary-dark disabled:opacity-60 transition-colors flex items-center justify-center gap-2";

export const SECONDARY_BUTTON_CLASS =
  "min-h-[44px] py-2.5 px-4 rounded-lg border border-slate-200 bg-white text-sm font-semibold text-neutral-dark hover:bg-slate-50 transition-colors flex items-center justify-center gap-2";
