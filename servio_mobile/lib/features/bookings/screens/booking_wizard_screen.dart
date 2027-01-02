import 'dart:async';

import 'package:flutter/material.dart';

import '../../../core/constants/servio_city_coverage.dart';
import '../../../core/router/route_names.dart';
import '../../../core/state/location_controller.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../features/discovery/controllers/discovery_catalog_controller.dart';
import '../../../features/discovery/models/service_model.dart';
import '../../../features/location/models/saved_address.dart';
import '../../../features/location/services/emsifa_region_service.dart';
import '../../../features/location/widgets/address_cascading_form.dart';
import '../../../features/service_orders/controllers/service_order_controller.dart';
import '../../../features/service_orders/models/service_order_enums.dart';
import '../../../shared/layouts/focused_page_scaffold.dart';
import '../../../shared/widgets/floating_toast.dart';
import '../models/booking_wizard_prefill.dart';
import '../models/booking_wizard_state.dart';
import '../widgets/wizard_chrome_bars.dart';
import '../widgets/wizard_step1_issue.dart';
import '../widgets/wizard_step2_location.dart';
import '../widgets/wizard_step3_schedule.dart';
import '../widgets/wizard_step4_summary.dart';

/// 4-step Service Booking Wizard screen (`CUST-11`, `/bookings/new`).
class BookingWizardScreen extends StatefulWidget {
  const BookingWizardScreen({
    super.key,
    this.serviceOrderController,
    this.locationController,
    this.catalogController,
    this.regionService,
    this.serviceId,
    this.providerId,
    this.cityCode,
    this.rebookOrderId,
  });

  final ServiceOrderController? serviceOrderController;
  final LocationController? locationController;
  final DiscoveryCatalogController? catalogController;
  final EmsifaRegionService? regionService;
  final String? serviceId;
  final String? providerId;
  final String? cityCode;
  final String? rebookOrderId;

  @override
  State<BookingWizardScreen> createState() => _BookingWizardScreenState();
}

class _BookingWizardScreenState extends State<BookingWizardScreen> {
  ServiceOrderController? _ownedOrderController;
  LocationController? _ownedLocationController;

  late BookingWizardState _state;
  late final TextEditingController _brandController;
  late final TextEditingController _issueController;
  late final TextEditingController _streetController;
  late final TextEditingController _notesController;
  late final ScrollController _scrollController;
  final GlobalKey<AddressCascadingFormState> _manualAddressFormKey =
      GlobalKey<AddressCascadingFormState>();

  int _currentStep = 1;
  bool _useManualAddressMode = false;
  bool _isSavingManualAddress = false;
  bool _isSubmitting = false;
  String? _stepError;
  String? _attachmentError;

  ServiceOrderController get _orderController =>
      widget.serviceOrderController ??
      (_ownedOrderController ??= ServiceOrderController());

  LocationController get _locationController =>
      widget.locationController ??
      (_ownedLocationController ??= LocationController());

  @override
  void initState() {
    super.initState();
    _state = BookingWizardPrefill.build(
      orderController: _orderController,
      locationController: _locationController,
      catalogController: widget.catalogController,
      serviceId: widget.serviceId,
      providerId: widget.providerId,
      cityCode: widget.cityCode,
      rebookOrderId: widget.rebookOrderId,
    );
    _brandController = TextEditingController(text: _state.brand);
    _issueController = TextEditingController(text: _state.issueDetails);
    _streetController = TextEditingController(text: _state.street);
    _notesController = TextEditingController(text: _state.notes);
    _scrollController = ScrollController();
    final catalog = widget.catalogController;
    if (catalog != null && catalog.useRemoteApi) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        unawaited(_hydrateRemoteCatalog(catalog));
      });
    }
  }

  Future<void> _hydrateRemoteCatalog(
    DiscoveryCatalogController catalog,
  ) async {
    final targetServiceId = _state.selectedServiceId ?? widget.serviceId;
    if (targetServiceId != null &&
        targetServiceId.trim().isNotEmpty &&
        _state.selectedService == null) {
      final active = _locationController.activeLocation;
      await catalog.loadServiceDetail(
        targetServiceId,
        lat: active.latitude,
        lng: active.longitude,
        cityCode: active.cityCode,
      );
    } else if (!catalog.hasLoadedInitial || catalog.services.isEmpty) {
      final active = _locationController.activeLocation;
      await catalog.loadInitialCatalog(
        lat: active.latitude,
        lng: active.longitude,
        cityCode: active.cityCode,
      );
    }
    if (!mounted) return;
    setState(() {
      var nextServiceId = _state.selectedServiceId;
      var nextProviderId = _state.selectedProviderId;
      if (nextServiceId == null && nextProviderId != null) {
        for (final item in catalog.services) {
          if (item.providerId == nextProviderId) {
            nextServiceId = item.id;
            break;
          }
        }
      }
      _state = _state.copyWith(
        selectedServiceId: nextServiceId,
        selectedProviderId: nextProviderId,
        catalogServices: catalog.services,
        catalogProviders: catalog.providers,
      );
    });
  }

  @override
  void dispose() {
    _brandController.dispose();
    _issueController.dispose();
    _streetController.dispose();
    _notesController.dispose();
    _scrollController.dispose();
    _ownedOrderController?.dispose();
    _ownedLocationController?.dispose();
    super.dispose();
  }

  Future<SavedAddress?> _saveAndSelectManualAddress({
    bool advanceToNextStep = false,
  }) async {
    final draft = await (_manualAddressFormKey.currentState
            ?.validateAndBuildResolvedAddress() ??
        Future<SavedAddress?>.value(null));
    if (!mounted) return null;
    if (draft == null) {
      setState(
        () => _stepError =
            'Lengkapi wilayah (provinsi hingga kelurahan), alamat jalan (min. 5 karakter), dan data penerima.',
      );
      return null;
    }

    final official = ServioCityCoverage.findCityByName(draft.city);
    final draftState = _state.copyWith(
      cityCode: draft.resolvedCityCode,
      cityLabel: official?.label ?? draft.city,
      latitude: draft.latitude,
      longitude: draft.longitude,
      street: draft.streetAddress,
      notes: draft.landmark ?? '',
    );
    final err = draftState.validateStep2();
    if (err != null) {
      setState(() {
        _state = draftState;
        _stepError = err;
      });
      return null;
    }

    setState(() {
      _stepError = null;
      _isSavingManualAddress = true;
    });
    final saveResult = await _locationController.createAddressRemote(
      draft,
      selectImmediately: true,
    );
    if (!mounted) return null;
    setState(() => _isSavingManualAddress = false);
    final saved = saveResult.address;
    final hasInvalidRemoteId =
        _locationController.isRemoteEnabled &&
        (saved == null ||
            saved.id.trim().isEmpty ||
            saved.id.startsWith('addr-'));
    if (!saveResult.isSuccess || saved == null || hasInvalidRemoteId) {
      final msg =
          saveResult.message ??
          'Gagal menyimpan alamat baru ke server. Pastikan data valid lalu coba lagi.';
      setState(() => _stepError = msg);
      FloatingToast.show(context, message: msg, type: ToastType.error);
      return null;
    }

    _handleSelectAddress(saved);
    setState(() {
      _useManualAddressMode = false;
      _stepError = null;
      if (advanceToNextStep) {
        _currentStep = 3;
      }
    });
    FloatingToast.show(
      context,
      message: 'Alamat baru disimpan & dipilih: ${saved.shortLabel}',
      type: ToastType.success,
    );
    if (advanceToNextStep && _scrollController.hasClients) {
      _scrollController.jumpTo(0);
    }
    return saved;
  }

  Future<void> _handleNextOrSubmit() async {
    if (_isSavingManualAddress || _isSubmitting) return;

    if (_currentStep == 2 && _useManualAddressMode) {
      await _saveAndSelectManualAddress(advanceToNextStep: true);
      return;
    }

    final error = switch (_currentStep) {
      1 => _state.validateStep1(),
      2 => _state.validateStep2(),
      3 => _state.validateStep3(),
      4 => _state.validateStep4(),
      _ => null,
    };

    if (error != null) {
      setState(() => _stepError = error);
      return;
    }

    if (_currentStep < 4) {
      setState(() {
        _stepError = null;
        _currentStep += 1;
      });
      if (_scrollController.hasClients) {
        _scrollController.jumpTo(0);
      }
      return;
    }

    _submitBooking();
  }

  void _handleBackStep() {
    if (_currentStep > 1) {
      setState(() {
        _stepError = null;
        _currentStep -= 1;
      });
      if (_scrollController.hasClients) {
        _scrollController.jumpTo(0);
      }
      return;
    }
    FocusedPageScaffold.popOrFallback(context);
  }

  Future<void> _submitBooking() async {
    if (_isSubmitting) return;
    final service = _state.selectedService;
    if (service == null) return;
    final provider =
        _state.selectedProvider ??
        widget.catalogController?.findProviderById(service.providerId);

    if (_orderController.hasRemoteSupport) {
      String? addressId =
          (_state.selectedAddressId != null &&
                  _state.selectedAddressId!.trim().isNotEmpty)
              ? _state.selectedAddressId!.trim()
              : null;
      if (addressId == null) {
        // Only fall back to active/saved address if the user hasn't typed a different street.
        final candidateId =
            _locationController.activeLocation.selectedAddressId ??
            (_locationController.savedAddresses.isNotEmpty
                ? _locationController.savedAddresses.first.id
                : null);
        if (candidateId != null && candidateId.isNotEmpty) {
          final matched = _locationController.savedAddresses
              .where((a) => a.id == candidateId)
              .firstOrNull;
          final stateStreet = _state.street.trim().toLowerCase();
          if (stateStreet.isEmpty ||
              (matched != null &&
                  matched.streetAddress.trim().toLowerCase() == stateStreet)) {
            addressId = candidateId;
          }
        }
      }
      if (addressId == null || addressId.isEmpty) {
        setState(() {
          _currentStep = 2;
          _stepError =
              'Simpan atau pilih alamat dari Buku Alamat sebelum membuat pesanan.';
        });
        FloatingToast.show(
          context,
          message:
              'Alamat belum tersimpan. Silakan simpan alamat baru atau pilih dari Buku Alamat.',
          type: ToastType.warning,
        );
        return;
      }

      setState(() => _isSubmitting = true);
      final uploadedRefs = <String>[];
      final updatedAttachments = <BookingAttachment>[];
      try {
        for (final att in _state.attachments) {
          if (att.uploadedUrl != null && att.uploadedUrl!.trim().isNotEmpty) {
            uploadedRefs.add(att.uploadedUrl!.trim());
            updatedAttachments.add(att);
            continue;
          }
          if (att.bytes == null || att.bytes!.isEmpty) {
            if (!mounted) return;
            setState(() => _isSubmitting = false);
            FloatingToast.show(
              context,
              message:
                  'File "${att.fileName}" tidak memiliki data media. Hapus lalu pilih ulang.',
              type: ToastType.error,
            );
            return;
          }
          final uploadedUrl = await _orderController.uploadCustomerMediaRemote(
            fileBytes: att.bytes,
            fileName: att.fileName,
            purpose: 'COMPLAINT',
          );
          if (!mounted) return;
          if (uploadedUrl == null || uploadedUrl.trim().isEmpty) {
            setState(() {
              _isSubmitting = false;
              _state = _state.copyWith(attachments: [
                ...updatedAttachments,
                ..._state.attachments.sublist(updatedAttachments.length),
              ]);
            });
            FloatingToast.show(
              context,
              message:
                  _orderController.syncError ??
                  'Gagal mengunggah lampiran "${att.fileName}".',
              type: ToastType.error,
            );
            return;
          }
          uploadedRefs.add(uploadedUrl.trim());
          updatedAttachments.add(att.copyWith(uploadedUrl: uploadedUrl.trim()));
        }

        if (updatedAttachments.isNotEmpty) {
          _state = _state.copyWith(attachments: updatedAttachments);
        }

        final isImmediate = _state.scheduleMode.toUpperCase() == 'SEKARANG';
        final DateTime startAt;
        if (isImmediate) {
          // Decision A1: Pesan Sekarang = jam sekarang (WIB/UTC+7) + buffer 30 menit
          startAt = DateTime.now().toUtc().add(const Duration(minutes: 30));
        } else {
          // Decision A1: Pesan Menjadwal = tanggal & jam pilihan dalam WIB (UTC+7)
          final hour = int.tryParse(_state.customHour) ?? 9;
          final minute = int.tryParse(_state.customMinute) ?? 0;
          startAt = DateTime.utc(
            _state.scheduledDate.year,
            _state.scheduledDate.month,
            _state.scheduledDate.day,
            hour,
            minute,
          ).subtract(const Duration(hours: 7));
        }
        final endAt = startAt.add(const Duration(hours: 2));
        final created = await _orderController.createBookingRemote(
          serviceOfferingId: service.id,
          addressId: addressId,
          scheduledStartAt: startAt,
          scheduledEndAt: endAt,
          complaintText: _state.issueDetails.trim(),
          symptomsJson: <String, dynamic>{
            'brand': _state.brand.trim(),
            'schedule_mode': _state.scheduleMode,
            'service_mode': _state.serviceMode,
          },
          customerMediaRefs: uploadedRefs,
          paymentMethod: _state.diagnosisFee > 0 ? _state.paymentMethod : null,
          paymentMethodOverride: _state.diagnosisFee > 0 ? 'HOSTED_CHECKOUT' : null,
        );
        if (!mounted) return;
        setState(() => _isSubmitting = false);
        if (created == null) {
          FloatingToast.show(
            context,
            message: _orderController.syncError ?? 'Pesanan belum berhasil dibuat. Coba lagi.',
            type: ToastType.error,
          );
          return;
        }
        FloatingToast.show(
          context,
          message: 'Pesanan ${created.orderNumber} berhasil dibuat',
          type: ToastType.success,
        );
        final nextRoute =
            (created.subStatus == ServiceOrderSubStatus.diagnosisPending ||
                    created.surveyFee > 0 && !created.isSurveyPaid)
                ? RouteNames.servicePayment(created.id)
                : RouteNames.orderDetail(created.id);
        Navigator.of(context).pushReplacementNamed(nextRoute);
        return;
      } catch (_) {
        if (mounted) {
          setState(() => _isSubmitting = false);
        }
        return;
      }
    }

    final created = _orderController.createBooking(
      serviceId: service.id,
      serviceTitle: service.title,
      providerId: provider?.id ?? service.providerId,
      providerName: provider?.name ?? service.providerName,
      brand: _state.brand.trim(),
      issueDetails: _state.issueDetails.trim(),
      attachmentNames: _state.attachments
          .map((a) => a.fileName)
          .toList(growable: false),
      addressStreet: _state.street.trim(),
      addressNotes: _state.notes.trim(),
      cityCode: _state.cityCode,
      cityLabel: _state.cityLabel,
      scheduleMode: _state.scheduleMode,
      scheduledDateLabel: _state.scheduledDateLabel,
      scheduledTimeLabel: _state.scheduledTimeLabel,
      surveyFee: _state.diagnosisFee,
      platformFee: _state.platformFee,
      paymentMethod: _state.diagnosisFee > 0 ? _state.paymentMethod : null,
    );

    FloatingToast.show(
      context,
      message: 'Pesanan ${created.orderNumber} berhasil dibuat',
      type: ToastType.success,
    );
    final nextRoute = _state.diagnosisFee > 0
        ? RouteNames.servicePayment(created.id)
        : RouteNames.orderDetail(created.id);
    Navigator.of(context).pushReplacementNamed(nextRoute);
  }

  void _handleSelectService(ServiceItemModel service) {
    setState(() {
      _stepError = null;
      _state = _state.copyWith(
        selectedServiceId: service.id,
        selectedProviderId: service.providerId,
        clearPaymentMethod: true,
      );
    });
  }

  void _handleAddAttachment(BookingAttachment item) {
    final result = _state.tryAddAttachment(item);
    setState(() {
      _state = result.state;
      _attachmentError = result.error;
    });
    if (result.error != null) {
      FloatingToast.show(
        context,
        message: result.error!,
        type: ToastType.warning,
      );
    }
  }

  void _handleSelectAddress(SavedAddress address) {
    _streetController.text = address.streetAddress;
    _notesController.text = address.landmark ?? '';
    setState(() {
      _stepError = null;
      _state = _state.copyWith(
        selectedAddressId: address.id,
        street: address.streetAddress,
        notes: address.landmark ?? '',
        cityCode: address.resolvedCityCode,
        cityLabel: address.city,
        latitude: address.latitude,
        longitude: address.longitude,
      );
    });
  }

  void _syncFromActiveLocation() {
    final active = _locationController.activeLocation;
    SavedAddress? matched;
    if (active.selectedAddressId != null) {
      for (final addr in _locationController.savedAddresses) {
        if (addr.id == active.selectedAddressId) {
          matched = addr;
          break;
        }
      }
    }
    if (matched != null) {
      _handleSelectAddress(matched);
      return;
    }
    final official = ServioCityCoverage.findCityByCode(active.cityCode);
    setState(() {
      _stepError = null;
      _state = _state.copyWith(
        clearAddressId: true,
        cityCode: active.cityCode,
        cityLabel: official?.label ?? active.label,
        latitude: active.latitude,
        longitude: active.longitude,
      );
    });
  }

  void _handleManualDraftChanged(AddressCascadingDraft draft) {
    final official = ServioCityCoverage.findCityByName(draft.city);
    final nextCityCode = draft.cityCode.isNotEmpty
        ? draft.cityCode
        : (official?.code ?? _state.cityCode);
    final nextCityLabel = draft.city.isNotEmpty
        ? (official?.label ?? draft.city)
        : _state.cityLabel;
    setState(() {
      _stepError = null;
      _state = _state.copyWith(
        clearAddressId: true,
        cityCode: nextCityCode,
        cityLabel: nextCityLabel,
        latitude: draft.latitude,
        longitude: draft.longitude,
        street: draft.street,
        notes: draft.notes,
      );
    });
  }

  @override
  Widget build(BuildContext context) {
    return FocusedPageScaffold(
      title: 'Pesan Jasa',
      subtitle: _state.selectedService?.providerName ?? 'Isi detail pesananmu',
      onBack: _handleBackStep,
      bottomBar: WizardBottomBar(
        currentStep: _currentStep,
        requiresSurveyPayment: _state.diagnosisFee > 0,
        isSubmitting: _isSubmitting || _isSavingManualAddress,
        onPrevious: _currentStep > 1 ? _handleBackStep : null,
        onNext: _handleNextOrSubmit,
      ),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(
              AppSpacing.lg,
              AppSpacing.md,
              AppSpacing.lg,
              AppSpacing.sm,
            ),
            child: WizardStepProgressBar(currentStep: _currentStep),
          ),
          Expanded(
            child: ListView(
              controller: _scrollController,
              padding: const EdgeInsets.fromLTRB(
                AppSpacing.lg,
                AppSpacing.sm,
                AppSpacing.lg,
                AppSpacing.lg,
              ),
              children: [
                if (_stepError != null) ...[
                  WizardStepErrorBanner(message: _stepError!),
                ],
                switch (_currentStep) {
                  1 => WizardStep1Issue(
                    state: _state,
                    brandController: _brandController,
                    issueController: _issueController,
                    onSelectService: _handleSelectService,
                    onBrandChanged: (val) => setState(() {
                      _stepError = null;
                      _state = _state.copyWith(brand: val);
                    }),
                    onIssueChanged: (val) => setState(() {
                      _stepError = null;
                      _state = _state.copyWith(issueDetails: val);
                    }),
                    onAddAttachment: _handleAddAttachment,
                    onRemoveAttachment: (id) => setState(() {
                      _attachmentError = null;
                      _state = _state.removeAttachment(id);
                    }),
                    attachmentError: _attachmentError,
                  ),
                  2 => WizardStep2Location(
                    state: _state,
                    streetController: _streetController,
                    notesController: _notesController,
                    savedAddresses: _locationController.savedAddresses,
                    onSelectAddress: _handleSelectAddress,
                    onStreetChanged: (val) => setState(() {
                      _stepError = null;
                      _state = _state.copyWith(street: val);
                    }),
                    onNotesChanged: (val) => setState(() {
                      _state = _state.copyWith(notes: val);
                    }),
                    onServiceModeChanged: (mode) => setState(() {
                      _stepError = null;
                      _state = _state.copyWith(serviceMode: mode);
                    }),
                    locationController: _locationController,
                    regionService: widget.regionService,
                    onLocationSynced: _syncFromActiveLocation,
                    useManualAddressMode: _useManualAddressMode,
                    onAddressInputModeChanged: (isManual) => setState(() {
                      _stepError = null;
                      _useManualAddressMode = isManual;
                      if (!isManual) {
                        _syncFromActiveLocation();
                      }
                    }),
                    manualAddressFormKey: _manualAddressFormKey,
                    defaultRecipientName:
                        _locationController.savedAddresses.firstOrNull?.recipientName,
                    defaultPhone:
                        _locationController.savedAddresses.firstOrNull?.phone,
                    onManualAddressDraftChanged: _handleManualDraftChanged,
                    onSaveManualAddress: () =>
                        unawaited(_saveAndSelectManualAddress(advanceToNextStep: false)),
                    isSavingManualAddress: _isSavingManualAddress,
                  ),
                  3 => WizardStep3Schedule(
                    state: _state,
                    onModeChanged: (mode) => setState(() {
                      _stepError = null;
                      _state = _state.copyWith(scheduleMode: mode);
                    }),
                    onDateChanged: (date) => setState(() {
                      _stepError = null;
                      _state = _state.copyWith(scheduledDate: date);
                    }),
                    onHourChanged: (hour) => setState(() {
                      _stepError = null;
                      _state = _state.copyWith(customHour: hour);
                    }),
                    onMinuteChanged: (minute) => setState(() {
                      _stepError = null;
                      _state = _state.copyWith(customMinute: minute);
                    }),
                    onQuickTimeSelected: (slot) {
                      final parts = slot.split(':');
                      if (parts.length != 2) return;
                      setState(() {
                        _stepError = null;
                        _state = _state.copyWith(
                          customHour: parts[0],
                          customMinute: parts[1],
                        );
                      });
                    },
                  ),
                  _ => WizardStep4Summary(
                    state: _state,
                    onPaymentMethodSelected: (method) => setState(() {
                      _stepError = null;
                      _state = _state.copyWith(paymentMethod: method);
                    }),
                    onTermsChanged: (accepted) => setState(() {
                      _stepError = null;
                      _state = _state.copyWith(termsAccepted: accepted);
                    }),
                  ),
                },
              ],
            ),
          ),
        ],
      ),
    );
  }
}
