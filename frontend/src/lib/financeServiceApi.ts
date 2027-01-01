/**
 * SERVIO MODUL 06 - FINANCE & S-PAY V3 API CLIENT
 * Connects directly to backend/services/finance-service (Port 8006)
 * Prefix: /api/v1/finance
 */

import { apiFetch, ApiResponse } from "./servioApi";

// -------------------------------------------------------------
// TYPES & CONTRACTS
// -------------------------------------------------------------

export interface FinancePaymentAllocation {
  id: string;
  payment_id: string;
  merchant_order_id: string;
  merchant_org_id: string;
  merchant_gross_subtotal_idr: number;
  shipping_fee_idr: number;
  merchant_commission_rate: number;
  merchant_commission_fee_idr: number;
  merchant_net_payable_idr: number;
  currency: string;
  created_at: string;
}

export interface PaymentInstructionPayload {
  type?: "DOKU_CHECKOUT" | "SERVIO_QRIS" | "SERVIO_VA" | "SERVIO_MANDIRI_BILL" | "DEMO_QRIS" | "DEMO_VA" | string;
  gateway?: string;
  environment?: string;
  order_domain?: "PRODUCT" | "SERVICE" | string;
  channel_code?: string;
  channel_name?: string;
  bank_code?: string;
  invoice_number?: string;
  token_id?: string;
  payment_url?: string;
  checkout_url?: string;
  redirect_url?: string;
  callback_url?: string;
  expired_date?: string;
  payment_due_date_minutes?: number;
  payment_method_types?: string[];
  va_number?: string;
  biller_code?: string;
  bill_key?: string;
  qr_url?: string;
  qr_string?: string;
  reference?: string;
  transaction_id?: string;
  instructions?: string[];
  steps?: string[];
  display_text?: string;
}

export interface FinancePaymentDetail {
  id?: string;
  payment_id?: string;
  checkout_group_id?: string;
  source_type?: string;
  source_id?: string;
  customer_id?: string;
  currency: string;
  product_subtotal_idr?: number;
  shipping_total_idr?: number;
  customer_app_fee_idr?: number;
  tax_idr?: number;
  base_amount_idr?: number;
  gateway_fee_idr?: number;
  gateway_fee_snapshot?: Record<string, unknown>;
  amount_idr?: number;
  total_payable_idr?: number;
  status?: "PENDING" | "PAID" | "FAILED" | "EXPIRED" | "CANCELLED" | "VOIDED" | "PARTIALLY_REFUNDED" | "REFUNDED";
  payment_status?: "PENDING" | "PAID" | "FAILED" | "EXPIRED" | "PARTIALLY_REFUNDED" | "REFUNDED";
  method?: string;
  channel_code?: string;
  provider?: string;
  provider_transaction_id?: string | null;
  gateway_env?: string;
  provider_reference?: string;
  fee_bearer?: string | null;
  net_settlement_idr?: number | null;
  can_retry_payment?: boolean;
  payment_method?: string;
  payment_reference?: string;
  qr_code_data?: string;
  virtual_account_number?: string;
  payment_url?: string;
  checkout_url?: string;
  payment_instruction?: PaymentInstructionPayload;
  expires_at: string;
  checkout_expires_at?: string;
  can_regenerate_qr?: boolean;
  paid_at?: string;
  email_receipt_status?: "PENDING" | "SENT" | "FAILED" | "SKIPPED" | string | null;
  email_receipt_sent_at?: string | null;
  is_real_payment?: boolean;
  mode?: string;
  disclaimer?: string;
  synced?: boolean;
  sync_message?: string;
  allocations?: FinancePaymentAllocation[];
}

export interface ActivePaymentChannel {
  code: string;
  name: string;
  category: "VA" | "QRIS" | string;
  fee_type: "FIXED" | "PERCENTAGE" | string;
  fee_fixed_idr: number;
  fee_percentage: number;
  estimated_fee_idr: number;
  estimated_total_idr?: number | null;
  subtitle?: string | null;
  display_title?: string | null;
  bank_code?: string;
}

export interface ActivePaymentChannelsResponse {
  mode: string;
  fee_bearer: "CUSTOMER" | string;
  channels: ActivePaymentChannel[];
}

export interface FinanceReceipt {
  receipt_number: string;
  payment_id: string;
  customer_id?: string;
  checkout_group_id?: string;
  source_id?: string;
  method?: string;
  channel_code?: string;
  payment_method?: string;
  paid_at: string;
  currency: string;
  total_paid_idr: number;
  email_receipt_status?: string | null;
  email_receipt_sent_at?: string | null;
  breakdown: {
    product_subtotal_idr: number;
    shipping_total_idr: number;
    customer_application_fee_idr?: number;
    customer_app_fee_idr?: number;
    payment_method_fee_idr?: number;
    tax_total_idr?: number;
    tax_idr?: number;
  };
  allocations?: Array<{
    merchant_order_id: string;
    merchant_org_id: string;
    merchant_gross_subtotal_idr: number;
    shipping_fee_idr: number;
  }>;
}

export interface CustomerRefundItem {
  id: string;
  payment_id?: string;
  payment_intent_id?: string;
  payment_allocation_id?: string;
  customer_spay_account_id?: string;
  merchant_order_id?: string;
  merchant_org_id?: string;
  checkout_group_id?: string;
  source_event_id?: string;
  order_cancellation_event_id?: string;
  decision_source?: string;
  reason_code?: string;
  refund_reason_scope?: string;
  requested_amount_idr?: number;
  funded_amount_idr?: number;
  credited_amount_idr?: number;
  gross_refund_amount_idr: number;
  customer_net_refund_idr: number;
  product_subtotal_idr?: number;
  shipping_customer_idr?: number;
  app_fee_allocated_idr?: number;
  status: "PENDING" | "PROCESSING" | "SUCCEEDED" | "FAILED" | "REVERSED";
  funded_at?: string;
  credited_at?: string;
  processed_at?: string;
  failure_reason?: string;
  created_at: string;
}

export interface CustomerSPayAccount {
  account_id: string;
  owner_type: "CUSTOMER";
  owner_id: string;
  currency: string;
  available_idr: number;
  withdrawal_locked_idr: number;
  minimum_withdrawal_idr: number;
  can_withdraw: boolean;
  source_label: "REFUND_ONLY";
  is_wallet_payment_enabled: boolean;
  disclaimer: string;
}

export interface MerchantSPayAccount {
  account_id: string;
  owner_type: "MERCHANT_ORGANIZATION";
  organization_id: string;
  currency: string;
  available_idr: number;
  withdrawal_locked_idr: number;
  pending_held_idr: number;
  minimum_withdrawal_idr: number;
  can_withdraw: boolean;
  disclaimer: string;
}

export interface SPayMovementEntity {
  id: string;
  spay_account_id: string;
  movement_type: "REFUND_CREDIT" | "MERCHANT_SETTLEMENT" | "WITHDRAWAL_LOCK" | "WITHDRAWAL_SETTLED" | "WITHDRAWAL_REVERSED" | "ADJUSTMENT";
  direction: "IN" | "OUT";
  amount_idr: number;
  balance_before_idr: number;
  balance_after_idr: number;
  reference_type: string;
  reference_id: string;
  description: string;
  created_at: string;
}

export interface HeldFundEntity {
  id: string;
  payment_allocation_id: string;
  merchant_order_id?: string;
  merchant_entitlement_idr: number;
  gross_held_idr?: number;
  completed_at?: string;
  order_completed_at?: string;
  eligible_release_at: string;
  hold_duration_hours?: number;
  status: "HELD" | "RELEASED" | "RELEASED_TO_SPAY" | "DISPUTED";
  released_at?: string;
  created_at?: string;
  allocation?: {
    id: string;
    finance_checkout_id?: string;
    merchant_order_id: string;
    merchant_org_id: string;
    product_subtotal_idr?: number;
    merchant_gross_subtotal_idr?: number;
    shipping_customer_idr?: number;
    shipping_fee_idr?: number;
    merchant_commission_idr?: number;
    merchant_commission_fee_idr?: number;
    merchant_net_entitlement_idr?: number;
    merchant_net_payable_idr?: number;
  };
}

export interface BankDestinationEntity {
  id: string;
  owner_type: "CUSTOMER" | "MERCHANT_ORGANIZATION";
  owner_external_id?: string;
  owner_id?: string;
  owner_role_type?: string;
  owner_role_label?: string;
  owner_display_name?: string | null;
  bank_name?: string;
  bank_code?: string;
  account_number?: string;
  account_last4?: string;
  masked_account_number?: string;
  account_holder_name?: string;
  account_holder_name_masked?: string;
  verification_status: "PENDING_VERIFICATION" | "VERIFIED" | "REJECTED" | "PENDING";
  verification_method?: string;
  is_default?: boolean;
  verified_at?: string;
  created_at: string;
}

export interface WithdrawalFeeTier {
  code: string;
  label: string;
  min_amount_idr: number;
  max_amount_idr: number;
  fee_idr: number;
}

export interface WithdrawalPolicyResponse {
  policy_version: string;
  min_withdrawal_idr: number;
  max_withdrawal_idr: number;
  withdrawal_mode: string;
  fee_deduction: string;
  tiers: WithdrawalFeeTier[];
  notes: string;
}

export interface WithdrawalStepUpOtpChallenge {
  challenge_id: string;
  purpose: string;
  auth_method: string;
  masked_email: string;
  delivery_state: string;
  expires_at: string;
  resend_available_at: string;
}

export interface WithdrawalQuoteResponse {
  quote_id: string;
  owner_type: string;
  owner_external_id: string;
  amount_idr?: number;
  requested_amount_idr: number;
  transfer_fee_idr: number;
  net_to_bank_idr?: number;
  net_disbursement_idr?: number;
  min_withdrawal_idr?: number;
  max_withdrawal_idr?: number;
  tier_code?: string;
  tier_label?: string;
  fee_policy_snapshot?: Record<string, unknown>;
  bank_destination_id: string;
  bank?: {
    bank_code: string;
    account_last4: string;
    account_holder_name_masked: string;
  };
  bank_name?: string;
  masked_account_number?: string;
  account_holder_name?: string;
  available_balance_before_idr?: number;
  remaining_balance_after_idr?: number;
  withdrawal_mode?: string;
  is_real_transfer?: boolean;
  warning?: string;
  expires_at: string;
  valid_until_seconds?: number;
}

export interface WithdrawalRequestEntity {
  withdrawal_id: string;
  id?: string;
  status: "PENDING" | "APPROVED" | "PROCESSING" | "SUCCEEDED" | "FAILED" | "REJECTED" | "REQUESTED";
  requested_amount_idr: number;
  transfer_fee_idr: number;
  net_to_bank_idr: number;
  locked_amount_idr?: number;
  remaining_available_idr?: number;
  bank_destination?: BankDestinationEntity;
  bank_snapshot_masked?: Record<string, unknown>;
  bank_transfer_reference?: string | null;
  has_transfer_proof?: boolean;
  actual_bank_fee_idr?: number | null;
  rejection_reason?: string | null;
  failure_reason?: string | null;
  is_mock?: boolean;
  provider?: string;
  mode?: string;
  message?: string;
  disclaimer?: string;
  initiated_at?: string;
  approved_at?: string | null;
  processing_at?: string | null;
  completed_at?: string | null;
  rejected_at?: string | null;
  failed_at?: string | null;
  created_at?: string;
}

// -------------------------------------------------------------
// FINANCE API CLIENT METHODS
// -------------------------------------------------------------

export const financeServiceApi = {
  // ===========================================================
  // CUSTOMER PAYMENTS & REFUNDS
  // ===========================================================
  customer: {
    async getActiveChannels(amountIdr?: number) {
      const qs = amountIdr && amountIdr > 0 ? `?amount_idr=${Math.round(amountIdr)}` : "";
      return apiFetch<ActivePaymentChannelsResponse>(`/finance/payment-channels/active${qs}`);
    },

    async getPayment(paymentId: string) {
      return apiFetch<FinancePaymentDetail>(`/finance/payments/${paymentId}`);
    },

    async syncPaymentStatus(paymentId: string) {
      const idempotencyKey =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? `fin-sync-${paymentId}-${crypto.randomUUID()}`
          : `fin-sync-${paymentId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      return apiFetch<FinancePaymentDetail>(`/finance/payments/${paymentId}/sync-status`, {
        method: "POST",
        headers: {
          "Idempotency-Key": idempotencyKey,
        },
      });
    },

    async getReceipt(paymentId: string) {
      return apiFetch<FinanceReceipt>(`/finance/payments/${paymentId}/receipt`);
    },

    async getRefunds() {
      return apiFetch<CustomerRefundItem[]>("/finance/me/refunds");
    },

    async getSpay() {
      return apiFetch<CustomerSPayAccount>("/finance/spay/me");
    },

    async getSpayMovements(params?: { movement_type?: string; per_page?: number; page?: number }) {
      const q = new URLSearchParams();
      if (params?.movement_type) q.append("movement_type", params.movement_type);
      if (params?.per_page) q.append("per_page", String(params.per_page));
      if (params?.page) q.append("page", String(params.page));
      const qs = q.toString();
      return apiFetch<{ data: SPayMovementEntity[]; total: number; current_page: number; last_page: number }>(
        `/finance/spay/me/movements${qs ? `?${qs}` : ""}`
      );
    },
  },

  // ===========================================================
  // MERCHANT S-PAY & HELD FUNDS
  // ===========================================================
  merchant: {
    async getSpay(orgId: string) {
      return apiFetch<MerchantSPayAccount>(`/finance/spay/organizations/${orgId}`);
    },

    async getSpayMovements(orgId: string, params?: { movement_type?: string; per_page?: number; page?: number }) {
      const q = new URLSearchParams();
      if (params?.movement_type) q.append("movement_type", params.movement_type);
      if (params?.per_page) q.append("per_page", String(params.per_page));
      if (params?.page) q.append("page", String(params.page));
      const qs = q.toString();
      return apiFetch<{ data: SPayMovementEntity[]; total: number; current_page: number; last_page: number }>(
        `/finance/spay/organizations/${orgId}/movements${qs ? `?${qs}` : ""}`
      );
    },

    async getHeldFunds(orgId?: string, params?: { status?: string; per_page?: number; page?: number }) {
      const q = new URLSearchParams();
      if (orgId) q.append("organization_id", orgId);
      if (params?.status) q.append("status", params.status);
      if (params?.per_page) q.append("per_page", String(params.per_page));
      if (params?.page) q.append("page", String(params.page));
      const qs = q.toString();
      return apiFetch<{ data: HeldFundEntity[]; total: number; current_page: number; last_page: number }>(
        `/finance/held-funds${qs ? `?${qs}` : ""}`
      );
    },
  },

  // ===========================================================
  // SHARED BANK DESTINATIONS & WITHDRAWALS
  // ===========================================================
  banking: {
    async getBankDestinations(ownerType?: "CUSTOMER" | "MERCHANT_ORGANIZATION", ownerId?: string) {
      const q = new URLSearchParams();
      if (ownerType) q.append("owner_type", ownerType);
      if (ownerId) q.append("owner_id", ownerId);
      const qs = q.toString();
      return apiFetch<BankDestinationEntity[]>(`/finance/bank-destinations${qs ? `?${qs}` : ""}`);
    },

    async addBankDestination(data: {
      bank_name: string;
      account_number: string;
      account_holder_name: string;
      owner_type?: "CUSTOMER" | "MERCHANT_ORGANIZATION";
      owner_id?: string;
    }) {
      return apiFetch<BankDestinationEntity>("/finance/bank-destinations", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },

    async verifyDemo(id: string) {
      return apiFetch<{ id: string; verification_status: string }>(`/finance/bank-destinations/${id}/verify-demo`, {
        method: "POST",
      });
    },

    async getWithdrawalPolicy() {
      return apiFetch<WithdrawalPolicyResponse>("/finance/withdrawals/policy");
    },

    async requestWithdrawalStepUpOtp(quoteId: string) {
      return apiFetch<WithdrawalStepUpOtpChallenge>("/finance/withdrawals/step-up/request", {
        method: "POST",
        body: JSON.stringify({ quote_id: quoteId }),
      });
    },

    async verifyWithdrawalStepUpOtp(data: { quote_id: string; challenge_id: string; otp: string }) {
      return apiFetch<{ step_up_reference: string; expires_at: string }>("/finance/withdrawals/step-up/verify", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },

    async quoteWithdrawal(data: {
      amount_idr: number;
      bank_destination_id: string;
      owner_type?: "CUSTOMER" | "MERCHANT_ORGANIZATION";
      owner_id?: string;
    }) {
      return apiFetch<WithdrawalQuoteResponse>("/finance/withdrawals/quote", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },

    async requestWithdrawal(data: {
      quote_id: string;
      bank_destination_id: string;
      step_up_reference: string;
      bank_details_confirmed: boolean;
    }) {
      return apiFetch<WithdrawalRequestEntity>("/finance/withdrawals", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },

    async getWithdrawals(params?: { status?: string; page?: number; per_page?: number }) {
      const q = new URLSearchParams();
      if (params?.status) q.append("status", params.status);
      if (params?.page) q.append("page", String(params.page));
      if (params?.per_page) q.append("per_page", String(params.per_page));
      const qs = q.toString();
      return apiFetch<{ data: WithdrawalRequestEntity[]; total: number; current_page: number; last_page: number }>(
        `/finance/withdrawals${qs ? `?${qs}` : ""}`
      );
    },

    async getWithdrawal(id: string) {
      return apiFetch<WithdrawalRequestEntity>(`/finance/withdrawals/${id}`);
    },
  },

  ops: {
    async syncPaymentStatus(paymentId: string) {
      return apiFetch<{ payment_id: string; status: string; email_receipt_status?: string; synced: boolean; message: string }>(
        `/finance/ops/payments/${paymentId}/sync-status`,
        { method: "POST" }
      );
    },

    async resendPaymentReceipt(paymentId: string) {
      return apiFetch<{ sent: boolean; status: string; sent_at?: string; message: string }>(
        `/finance/ops/payments/${paymentId}/resend-receipt`,
        { method: "POST" }
      );
    },

    async testGatewayConnection() {
      return apiFetch<{ connected: boolean; environment: string; message: string }>(
        `/finance/ops/payment-configuration/test-connection`,
        { method: "POST" }
      );
    },

    async getWithdrawals(params?: { status?: string; owner_type?: string; q?: string; page?: number; per_page?: number }) {
      const q = new URLSearchParams();
      if (params?.status && params.status !== "ALL") q.append("status", params.status);
      if (params?.owner_type && params.owner_type !== "ALL") q.append("owner_type", params.owner_type);
      if (params?.q) q.append("q", params.q);
      if (params?.page) q.append("page", String(params.page));
      if (params?.per_page) q.append("per_page", String(params.per_page));
      const qs = q.toString();
      return apiFetch<{ data: Record<string, unknown>[]; total: number; current_page: number; last_page: number }>(
        `/finance/ops/withdrawals${qs ? `?${qs}` : ""}`
      );
    },

    async getWithdrawalDetail(id: string) {
      return apiFetch<Record<string, unknown>>(`/finance/ops/withdrawals/${id}`);
    },

    async approveWithdrawal(id: string, notes?: string) {
      return apiFetch<{ withdrawal_id: string; status: string; approved_at?: string }>(
        `/finance/ops/withdrawals/${id}/approve`,
        { method: "POST", body: JSON.stringify({ notes: notes || undefined }) }
      );
    },

    async rejectWithdrawal(id: string, reason: string) {
      return apiFetch<{ withdrawal_id: string; status: string; rejection_reason?: string }>(
        `/finance/ops/withdrawals/${id}/reject`,
        { method: "POST", body: JSON.stringify({ reason }) }
      );
    },

    async startProcessingWithdrawal(id: string, notes?: string) {
      return apiFetch<{ withdrawal_id: string; status: string; processing_at?: string }>(
        `/finance/ops/withdrawals/${id}/start-processing`,
        { method: "POST", body: JSON.stringify({ notes: notes || undefined }) }
      );
    },

    async completeWithdrawal(id: string, formData: FormData) {
      return apiFetch<{ withdrawal_id: string; status: string; bank_transfer_reference?: string; has_transfer_proof?: boolean }>(
        `/finance/ops/withdrawals/${id}/complete`,
        { method: "POST", body: formData }
      );
    },

    async failWithdrawal(id: string, reason: string, failureCode?: string) {
      return apiFetch<{ withdrawal_id: string; status: string; failure_reason?: string }>(
        `/finance/ops/withdrawals/${id}/fail`,
        { method: "POST", body: JSON.stringify({ reason, failure_code: failureCode || undefined }) }
      );
    },

    async getBankDestinations(params?: { status?: string; owner_type?: string; page?: number; per_page?: number }) {
      const q = new URLSearchParams();
      if (params?.status && params.status !== "ALL") q.append("status", params.status);
      if (params?.owner_type && params.owner_type !== "ALL") q.append("owner_type", params.owner_type);
      if (params?.page) q.append("page", String(params.page));
      if (params?.per_page) q.append("per_page", String(params.per_page));
      const qs = q.toString();
      return apiFetch<{ data: BankDestinationEntity[]; total: number; current_page: number; last_page: number }>(
        `/finance/ops/bank-destinations${qs ? `?${qs}` : ""}`
      );
    },

    async verifyBankDestination(id: string) {
      return apiFetch<{ id: string; verification_status: string; verification_method: string }>(
        `/finance/ops/bank-destinations/${id}/verify`,
        { method: "POST" }
      );
    },

    async rejectBankDestination(id: string, reason: string) {
      return apiFetch<{ id: string; verification_status: string; rejection_reason?: string }>(
        `/finance/ops/bank-destinations/${id}/reject`,
        { method: "POST", body: JSON.stringify({ reason }) }
      );
    },
  },
};
