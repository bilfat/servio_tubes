import 'dart:async';
import 'dart:collection';

import 'package:flutter/foundation.dart';
import 'package:servio_mobile/features/spay/models/spay_models.dart';
import 'package:servio_mobile/features/spay/services/finance_api_service.dart';

/// Refund-only S-Pay customer wallet controller (`CUST-21`).
///
/// Enforces `REFUND_ONLY` ledger semantics: zero top-up and zero checkout payment
/// deduction. Only refund credits and 2-stage verified bank withdrawals are allowed.
class SPayWalletController extends ChangeNotifier {
  SPayWalletController({
    FinanceApiService? apiService,
    bool Function()? canUseRemote,
    int? initialAvailableBalance,
    int? initialWithdrawalLocked,
    List<SPayRefundItem>? initialRefunds,
    List<SPayMovementItem>? initialMovements,
    List<BankDestinationModel>? initialBanks,
    List<WithdrawalRequestModel>? initialWithdrawals,
  }) : _apiService = apiService,
       _canUseRemote = canUseRemote,
       _availableBalance = initialAvailableBalance ?? 0,
       _withdrawalLocked = initialWithdrawalLocked ?? 0,
       _refunds = List<SPayRefundItem>.of(initialRefunds ?? const []),
       _movements = List<SPayMovementItem>.of(initialMovements ?? const []),
       _banks = List<BankDestinationModel>.of(initialBanks ?? const []),
       _withdrawals = List<WithdrawalRequestModel>.of(
         initialWithdrawals ?? const [],
       );

  static const String sourceLabel = 'REFUND_ONLY';
  static const bool isWalletPaymentEnabled = false;
  static const int minWithdrawalAmount = 20000;
  static const int maxWithdrawalAmount = 20000000;
  static const int tier1MaxAmount = 5000000;
  static const int tier1AdminFee = 8000;
  static const int tier2AdminFee = 11000;

  Map<String, dynamic>? _withdrawalPolicy;
  int get minWithdrawalLimit =>
      (_withdrawalPolicy?['min_withdrawal_idr'] as num?)?.toInt() ??
      minWithdrawalAmount;
  int get maxWithdrawalLimit =>
      (_withdrawalPolicy?['max_withdrawal_idr'] as num?)?.toInt() ??
      maxWithdrawalAmount;
  List<Map<String, dynamic>> get withdrawalPolicyTiers {
    final raw = _withdrawalPolicy?['tiers'];
    if (raw is List) {
      return raw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList(growable: false);
    }
    return const [
      {
        'label': 'Rp20.000 - Rp5.000.000',
        'min_amount_idr': 20000,
        'max_amount_idr': 5000000,
        'fee_idr': 8000,
      },
      {
        'label': 'Rp5.000.001 - Rp20.000.000',
        'min_amount_idr': 5000001,
        'max_amount_idr': 20000000,
        'fee_idr': 11000,
      },
    ];
  }

  /// Calculates estimated admin fee using backend policy tiers (offline preview fallback only).
  int resolveAdminFee(int amount) {
    for (final tier in withdrawalPolicyTiers) {
      final min = (tier['min_amount_idr'] as num?)?.toInt() ?? 0;
      final max = (tier['max_amount_idr'] as num?)?.toInt() ?? 0;
      if (amount >= min && amount <= max) {
        return (tier['fee_idr'] as num?)?.toInt() ?? tier1AdminFee;
      }
    }
    return amount > tier1MaxAmount ? tier2AdminFee : tier1AdminFee;
  }

  final FinanceApiService? _apiService;
  final bool Function()? _canUseRemote;
  int _availableBalance;
  int _withdrawalLocked;
  List<SPayRefundItem> _refunds;
  List<SPayMovementItem> _movements;
  List<BankDestinationModel> _banks;
  List<WithdrawalRequestModel> _withdrawals;
  int _nextSequence = 200;
  bool _isSyncing = false;
  String? _syncError;
  bool _hasSyncedRemote = false;
  bool _disposed = false;
  Future<void>? _syncInFlight;

  bool get hasRemoteSupport =>
      _apiService != null && (_canUseRemote?.call() ?? true);
  bool get isSyncing => _isSyncing;
  String? get syncError => _syncError;
  bool get hasSyncedRemote => _hasSyncedRemote;

  void _safeNotify() {
    if (!_disposed) {
      notifyListeners();
    }
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }

  int get availableBalance => _availableBalance;
  int get withdrawalLocked => _withdrawalLocked;

  int get pendingRefundTotal => _refunds
      .where(
        (r) =>
            r.status == SPayRefundStatus.pending ||
            r.status == SPayRefundStatus.processing,
      )
      .fold<int>(0, (sum, r) => sum + r.amount);

  List<SPayRefundItem> get refunds => UnmodifiableListView(_refunds);
  List<SPayMovementItem> get movements => UnmodifiableListView(_movements);
  List<BankDestinationModel> get banks => UnmodifiableListView(_banks);
  List<BankDestinationModel> get verifiedBanks => UnmodifiableListView(
    _banks
        .where((b) => b.verificationStatus == BankVerificationStatus.verified)
        .toList(growable: false),
  );
  List<WithdrawalRequestModel> get withdrawals =>
      UnmodifiableListView(_withdrawals);

  /// Records a refund disbursement from order cancellation or After-Sales `07`.
  ///
  /// Credits [_availableBalance] and appends a [SPayMovementType.creditRefund]
  /// ledger entry only when [status] is [SPayRefundStatus.succeeded].
  SPayRefundItem? creditRefund({
    required int amount,
    required SPayRefundSource source,
    required String referenceId,
    required String title,
    String? description,
    SPayRefundStatus status = SPayRefundStatus.succeeded,
  }) {
    final trimmedRef = referenceId.trim();
    final trimmedTitle = title.trim();
    if (amount <= 0 || trimmedRef.isEmpty || trimmedTitle.isEmpty) {
      return null;
    }

    final seq = _nextSequence++;
    final refNo = 'RFN-2026-${seq.toString().padLeft(4, '0')}';
    final isWarrantyRef = trimmedRef.toLowerCase().startsWith('wrm');
    final note = description?.trim();

    final refund = SPayRefundItem(
      id: 'ref-$seq',
      referenceNumber: refNo,
      source: source,
      status: status,
      amount: amount,
      title: trimmedTitle,
      orderId: isWarrantyRef ? null : trimmedRef,
      warrantyClaimId: isWarrantyRef ? trimmedRef : null,
      createdAtLabel: 'Baru saja',
      timelineNotes: [
        if (note != null && note.isNotEmpty) note,
        status == SPayRefundStatus.succeeded
            ? 'Dana Rp $amount dikreditkan ke saldo S-Pay Refund'
            : 'Pengajuan refund tercatat (${status.labelId})',
      ],
    );

    _refunds.insert(0, refund);

    if (status == SPayRefundStatus.succeeded) {
      _availableBalance += amount;
      _movements.insert(
        0,
        SPayMovementItem(
          id: 'mov-$seq',
          type: SPayMovementType.creditRefund,
          amount: amount,
          balanceAfter: _availableBalance,
          title: trimmedTitle,
          referenceCode: refNo,
          createdAtLabel: 'Baru saja',
        ),
      );
    }

    notifyListeners();
    return refund;
  }

  /// Registers a customer bank destination starting in `pendingVerification`.
  BankDestinationModel? addBankAccount({
    required SupportedBank bank,
    required String accountNumber,
    required String accountHolderName,
  }) {
    final digits = accountNumber.replaceAll(RegExp(r'\D'), '');
    final holder = accountHolderName.trim();
    if (digits.length < 6 || holder.isEmpty) {
      return null;
    }

    final seq = _nextSequence++;
    final created = BankDestinationModel(
      id: 'bnk-${bank.code.toLowerCase()}-$seq',
      bank: bank,
      accountNumber: digits,
      accountHolderName: holder,
      verificationStatus: BankVerificationStatus.pendingVerification,
    );
    _banks.insert(0, created);
    notifyListeners();
    return created;
  }

  /// Transitions a bank destination from `pendingVerification` to `verified`.
  BankDestinationModel? verifyBankAccount(String bankId) {
    final idx = _banks.indexWhere((b) => b.id == bankId.trim());
    if (idx < 0) return null;

    final current = _banks[idx];
    if (current.verificationStatus !=
        BankVerificationStatus.pendingVerification) {
      return null;
    }

    final updated = current.copyWith(
      verificationStatus: BankVerificationStatus.verified,
    );
    _banks[idx] = updated;
    notifyListeners();
    return updated;
  }

  /// Stage 1 withdrawal quote validating bounds `[minWithdrawalLimit, maxWithdrawalLimit]` & `availableBalance`.
  WithdrawalQuoteModel? quoteWithdrawal(int amount, {String? bankId}) {
    if (amount < minWithdrawalLimit ||
        amount > maxWithdrawalLimit ||
        amount > _availableBalance) {
      return null;
    }
    final verified = verifiedBanks;
    if (verified.isEmpty) return null;
    final String resolvedBankId;
    if (bankId != null) {
      final trimmed = bankId.trim();
      if (!verified.any((b) => b.id == trimmed)) return null;
      resolvedBankId = trimmed;
    } else {
      resolvedBankId = verified.first.id;
    }
    final fee = resolveAdminFee(amount);
    return WithdrawalQuoteModel(
      bankDestinationId: resolvedBankId,
      grossAmount: amount,
      transferFee: fee,
      netAmount: amount - fee,
      railLabel: 'Transfer Manual Admin',
    );
  }

  /// Refreshes S-Pay ledger state and notifies observers (`CUST-21`).
  void refreshWallet() {
    if (hasRemoteSupport) {
      unawaited(refreshWalletRemote());
      return;
    }
    notifyListeners();
  }

  /// Syncs S-Pay balance, movements, refunds, bank destinations, and withdrawals from `:8006`.
  Future<void> refreshWalletRemote() {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) return Future<void>.value();
    final inFlight = _syncInFlight;
    if (inFlight != null) return inFlight;

    final future = () async {
      _isSyncing = true;
      _syncError = null;
      _safeNotify();
      try {
        final summary = await api.fetchSPayAccount();
        final movements = await api.fetchSPayMovements();
        final refunds = await api.fetchCustomerRefunds();
        final banks = await api.fetchBankDestinations();
        final withdrawals = await api.fetchWithdrawals();
        try {
          _withdrawalPolicy = await api.fetchWithdrawalPolicy();
        } catch (_) {}

        _availableBalance = summary.availableIdr;
        _withdrawalLocked = summary.withdrawalLockedIdr;
        _movements = List<SPayMovementItem>.of(movements);
        _refunds = List<SPayRefundItem>.of(refunds);
        _banks = List<BankDestinationModel>.of(banks);
        _withdrawals = List<WithdrawalRequestModel>.of(withdrawals);
        _hasSyncedRemote = true;
      } catch (error) {
        _syncError = error.toString();
      } finally {
        _isSyncing = false;
        _syncInFlight = null;
        _safeNotify();
      }
    }();
    _syncInFlight = future;
    return future;
  }

  /// Registers a customer bank destination on `:8006` (or offline fallback).
  Future<BankDestinationModel?> addBankAccountRemote({
    required SupportedBank bank,
    required String accountNumber,
    required String accountHolderName,
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) {
      return addBankAccount(
        bank: bank,
        accountNumber: accountNumber,
        accountHolderName: accountHolderName,
      );
    }
    try {
      final created = await api.addBankDestination(
        bankCode: bank.code,
        accountNumber: accountNumber.replaceAll(RegExp(r'\D'), ''),
        accountHolderName: accountHolderName.trim(),
      );
      _banks.insert(0, created);
      _syncError = null;
      _safeNotify();
      return created;
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Requests Stage 1 withdrawal quote via `:8006` `POST /withdrawals/quote`.
  Future<({String quoteId, WithdrawalQuoteModel quote})?> quoteWithdrawalRemote(
    int amount, {
    required String bankId,
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) {
      final q = quoteWithdrawal(amount, bankId: bankId);
      if (q == null) return null;
      return (quoteId: 'local-qt', quote: q);
    }
    try {
      final result = await api.quoteWithdrawal(
        amountIdr: amount,
        bankDestinationId: bankId,
      );
      _syncError = null;
      return result;
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Requests an email OTP challenge for withdrawal step-up verification.
  Future<Map<String, dynamic>?> requestWithdrawalStepUpOtpRemote(
    String quoteId,
  ) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) return null;
    try {
      final data = await api.requestWithdrawalStepUpOtp(quoteId: quoteId);
      _syncError = null;
      return data;
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Verifies 6-digit email OTP and returns signed `step_up_reference`.
  Future<String?> verifyWithdrawalStepUpOtpRemote({
    required String quoteId,
    required String challengeId,
    required String otp,
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) return null;
    try {
      final ref = await api.verifyWithdrawalStepUpOtp(
        quoteId: quoteId,
        challengeId: challengeId,
        otp: otp,
      );
      _syncError = null;
      return ref.isEmpty ? null : ref;
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Executes 2-stage withdrawal via `:8006` `POST /withdrawals/quote` + `POST /withdrawals`.
  Future<WithdrawalRequestModel?> submitWithdrawalRemote({
    required int amount,
    required String bankId,
    String? quoteId,
    String? stepUpReference,
  }) async {
    final api = _apiService;
    if (api == null || !hasRemoteSupport) {
      return submitWithdrawal(amount: amount, bankId: bankId);
    }
    if (stepUpReference == null || stepUpReference.trim().isEmpty) {
      _syncError = 'Verifikasi keamanan OTP email wajib diselesaikan sebelum penarikan.';
      _safeNotify();
      return null;
    }
    final bankIndex = _banks.indexWhere((b) => b.id == bankId.trim());
    if (bankIndex < 0) return null;
    final bank = _banks[bankIndex];
    try {
      final resolvedQuoteId =
          (quoteId != null && quoteId.isNotEmpty)
          ? quoteId
          : (await api.quoteWithdrawal(
              amountIdr: amount,
              bankDestinationId: bank.id,
            )).quoteId;
      final created = await api.createWithdrawal(
        quoteId: resolvedQuoteId,
        bankDestinationId: bank.id,
        bankLabel: bank.bank.shortName,
        maskedAccountNumber: bank.maskedAccountNumber,
        accountHolderName: bank.accountHolderName,
        stepUpReference: stepUpReference,
      );
      _availableBalance = created.remainingAvailableIdr;
      _withdrawalLocked += created.withdrawal.grossAmount;
      _withdrawals.insert(0, created.withdrawal);
      _syncError = null;
      _safeNotify();
      return created.withdrawal;
    } catch (error) {
      _syncError = error.toString();
      _safeNotify();
      return null;
    }
  }

  /// Stage 2 withdrawal submission: debits [_availableBalance], locks funds, and records ledger debit.
  /// When [simulateFailure] is `true`, records a `FAILED` attempt without deducting balance.
  WithdrawalRequestModel? submitWithdrawal({
    required int amount,
    required String bankId,
    bool simulateFailure = false,
  }) {
    if (amount < minWithdrawalLimit ||
        amount > maxWithdrawalLimit ||
        amount > _availableBalance) {
      return null;
    }

    final bankIndex = _banks.indexWhere((b) => b.id == bankId.trim());
    if (bankIndex < 0) return null;
    final bank = _banks[bankIndex];
    if (bank.verificationStatus != BankVerificationStatus.verified) {
      return null;
    }

    final seq = _nextSequence++;
    final refNo = 'WDL-2026-${seq.toString().padLeft(4, '0')}';
    final fee = resolveAdminFee(amount);

    if (simulateFailure) {
      final failedRequest = WithdrawalRequestModel(
        id: 'wd-$seq',
        referenceNumber: refNo,
        bankDestinationId: bank.id,
        bankLabel: bank.bank.shortName,
        maskedAccountNumber: bank.maskedAccountNumber,
        accountHolderName: bank.accountHolderName,
        grossAmount: amount,
        transferFee: fee,
        netAmount: amount - fee,
        status: WithdrawalStatus.failed,
        createdAtLabel: 'Baru saja',
      );
      _withdrawals.insert(0, failedRequest);
      notifyListeners();
      return failedRequest;
    }

    _availableBalance -= amount;
    _withdrawalLocked += amount;

    _movements.insert(
      0,
      SPayMovementItem(
        id: 'mov-$seq',
        type: SPayMovementType.debitWithdrawal,
        amount: amount,
        balanceAfter: _availableBalance,
        title: 'Pencairan Dana ke ${bank.bank.shortName} ${bank.maskedAccountNumber}',
        referenceCode: refNo,
        createdAtLabel: 'Baru saja',
      ),
    );

    final request = WithdrawalRequestModel(
      id: 'wd-$seq',
      referenceNumber: refNo,
      bankDestinationId: bank.id,
      bankLabel: bank.bank.shortName,
      maskedAccountNumber: bank.maskedAccountNumber,
      accountHolderName: bank.accountHolderName,
      grossAmount: amount,
      transferFee: fee,
      netAmount: amount - fee,
      status: WithdrawalStatus.requested,
      createdAtLabel: 'Baru saja',
    );
    _withdrawals.insert(0, request);

    notifyListeners();
    return request;
  }

  /// Clears S-Pay wallet state on customer logout.
  void resetForLogout() {
    _isSyncing = false;
    _syncError = null;
    _hasSyncedRemote = false;
    _syncInFlight = null;
    _availableBalance = 0;
    _withdrawalLocked = 0;
    _refunds = <SPayRefundItem>[];
    _movements = <SPayMovementItem>[];
    _banks = <BankDestinationModel>[];
    _withdrawals = <WithdrawalRequestModel>[];
    _nextSequence = 200;
    _safeNotify();
  }
}
