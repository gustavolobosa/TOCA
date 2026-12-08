export type DirectDestination = "instagram" | "whatsapp" | "google_review" | "generic";
export type DestinationType = DirectDestination | "options";
export type OptionIcon = "link" | "book" | "calendar" | "pin";
export type OptionButton = {
  id: string;
  type: DirectDestination;
  title: string;
  description: string;
  icon: OptionIcon;
  url: string;
};
export type EventDestinationType = DestinationType | "unknown";

export type Profile = {
  id: string;
  name: string;
  email: string;
  is_active: boolean;
  is_admin: boolean;
  must_change_password: boolean;
  token_valid_after: number;
  created_at: string;
};

export type NfcGroup = {
  id: string;
  owner_id: string;
  name: string;
  destination_type: DestinationType;
  destination_url: string;
  option_buttons: OptionButton[];
  revision: number;
};

export type NfcLink = {
  group_id?: string | null;
  id: number;
  owner_id: string;
  name: string;
  slug: string;
  destination_url: string;
  destination_type: DestinationType;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  requires_configuration: boolean;
  is_test: boolean;
  billing_expires_at?: string | null;
  billing_blocked?: boolean;
};

export type NfcLinkSummary = NfcLink & {
  billing_active?: boolean;
  awaiting_first_payment?: boolean;
  total_taps: number;
  last_touched_at: string | null;
};

export type RedirectEvent = {
  id: number;
  nfc_link_id: number;
  destination_url: string;
  destination_type: EventDestinationType;
  created_at: string;
};

export type DestinationHistory = {
  id: number;
  nfc_link_id: number;
  destination_url: string;
  destination_type: EventDestinationType;
  created_at: string;
};

export type ActionState = { error?: string; success?: string };
