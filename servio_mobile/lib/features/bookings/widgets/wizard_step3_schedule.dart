import 'package:flutter/material.dart';
import 'package:phosphor_flutter/phosphor_flutter.dart';

import '../../../customer_ui/customer_ui.dart';
import '../models/booking_wizard_state.dart';
import 'wizard_step3_controls.dart';

/// Step 3 of Booking Wizard (`L13`, A05):
/// Clean single slot grid without conflicting 00–23 / 00–59 dropdowns.
/// Filters out past hours on today and explicitly states requests await
/// provider confirmation (`prompt.md` §4.3).
class WizardStep3Schedule extends StatelessWidget {
  const WizardStep3Schedule({
    super.key,
    required this.state,
    required this.onModeChanged,
    required this.onDateChanged,
    required this.onHourChanged,
    required this.onMinuteChanged,
    required this.onQuickTimeSelected,
  });

  final BookingWizardState state;
  final ValueChanged<String> onModeChanged;
  final ValueChanged<DateTime> onDateChanged;
  final ValueChanged<String> onHourChanged;
  final ValueChanged<String> onMinuteChanged;
  final ValueChanged<String> onQuickTimeSelected;

  static const List<String> _validSlots = <String>[
    '08:00',
    '09:00',
    '10:00',
    '11:00',
    '13:00',
    '14:00',
    '15:00',
    '16:00',
    '17:00',
  ];

  bool _isToday(DateTime d) {
    final now = DateTime.now();
    return d.year == now.year && d.month == now.month && d.day == now.day;
  }

  List<String> _availableSlotsForDate() {
    if (!_isToday(state.scheduledDate)) return _validSlots;
    final now = DateTime.now();
    return _validSlots
        .where((slot) {
          final parts = slot.split(':');
          final h = int.tryParse(parts[0]) ?? 0;
          final m = int.tryParse(parts[1]) ?? 0;
          final dt = DateTime(now.year, now.month, now.day, h, m);
          return dt.isAfter(now);
        })
        .toList(growable: false);
  }

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final isScheduledLater = state.scheduleMode == 'NANTI';
    final availableSlots = _availableSlotsForDate();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'Pilih waktu kunjungan',
          style: CustomerTypeTokens.heading3.copyWith(color: c.textPrimary),
        ),
        const SizedBox(height: CustomerSpace.s1),
        Text(
          'Pilih kedatangan secepatnya atau ajukan tanggal dan jam yang kamu inginkan.',
          style: CustomerTypeTokens.body.copyWith(color: c.textSecondary),
        ),
        const SizedBox(height: CustomerSpace.s3),
        WizardScheduleModeCard(
          cardKey: const ValueKey('wizard_mode_sekarang'),
          icon: PhosphorIconsFill.lightning,
          title: 'Secepatnya',
          subtitle:
              'Permintaan kedatangan hari ini sesuai ketersediaan teknisi.',
          selected: state.scheduleMode == 'SEKARANG',
          onTap: () => onModeChanged('SEKARANG'),
        ),
        const SizedBox(height: CustomerSpace.s2),
        WizardScheduleModeCard(
          cardKey: const ValueKey('wizard_mode_nanti'),
          icon: PhosphorIconsFill.calendarCheck,
          title: 'Pilih jadwal',
          subtitle: 'Ajukan tanggal dan jam kunjungan pilihanmu.',
          selected: isScheduledLater,
          onTap: () => onModeChanged('NANTI'),
        ),
        if (isScheduledLater) ...[
          const SizedBox(height: CustomerSpace.s4),
          Text(
            'Tanggal',
            style: CustomerTypeTokens.bodyMedium.copyWith(
              color: c.textPrimary,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: CustomerSpace.s2),
          Wrap(
            spacing: CustomerSpace.s2,
            runSpacing: CustomerSpace.s2,
            children: List<Widget>.generate(7, (offset) {
              final now = DateTime.now();
              final date = DateTime(
                now.year,
                now.month,
                now.day,
              ).add(Duration(days: offset));
              final selected =
                  state.scheduledDate.year == date.year &&
                  state.scheduledDate.month == date.month &&
                  state.scheduledDate.day == date.day;
              final pillLabel = switch (offset) {
                0 => 'Hari ini',
                1 => 'Besok',
                2 => 'Lusa',
                _ =>
                  '${date.day} ${BookingWizardState.monthNamesId[date.month - 1]}',
              };
              return ChoiceChip(
                key: ValueKey('wizard_quick_date_$offset'),
                label: Text(pillLabel),
                selected: selected,
                onSelected: (_) => onDateChanged(date),
                selectedColor: c.surfaceSky,
                backgroundColor: c.surfaceDefault,
                labelStyle: CustomerTypeTokens.caption.copyWith(
                  color: selected ? c.brandDeepBlue : c.textPrimary,
                  fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                ),
                side: BorderSide(
                  color: selected ? c.brandDeepBlue : c.lineSubtle,
                ),
                shape: RoundedRectangleBorder(
                  borderRadius: CustomerRadius.fullAll,
                ),
              );
            }),
          ),
          const SizedBox(height: CustomerSpace.s2),
          InkWell(
            key: const ValueKey('wizard_date_picker_btn'),
            onTap: () => _pickDate(context),
            borderRadius: CustomerRadius.mdAll,
            child: Container(
              constraints: const BoxConstraints(
                minHeight: CustomerSizes.touchMin,
              ),
              padding: const EdgeInsets.symmetric(
                horizontal: CustomerSpace.s3,
                vertical: CustomerSpace.s3,
              ),
              decoration: BoxDecoration(
                color: c.surfaceDefault,
                borderRadius: CustomerRadius.mdAll,
                border: Border.all(color: c.lineSubtle),
              ),
              child: Row(
                children: [
                  Icon(
                    PhosphorIconsRegular.calendarBlank,
                    size: 20,
                    color: c.brandDeepBlue,
                  ),
                  const SizedBox(width: CustomerSpace.s2),
                  Expanded(
                    child: Text(
                      _formatFullDate(state.scheduledDate),
                      style: CustomerTypeTokens.tabular(
                        CustomerTypeTokens.bodyMedium.copyWith(
                          color: c.textPrimary,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ),
                  Text(
                    'Ubah',
                    style: CustomerTypeTokens.caption.copyWith(
                      color: c.textLink,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: CustomerSpace.s4),
          Text(
            'Pilih jam (WIB)',
            style: CustomerTypeTokens.bodyMedium.copyWith(
              color: c.textPrimary,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: CustomerSpace.s2),
          if (availableSlots.isEmpty)
            Container(
              padding: const EdgeInsets.all(CustomerSpace.cardPad),
              decoration: BoxDecoration(
                color: c.statusWarning.background,
                borderRadius: CustomerRadius.mdAll,
                border: Border.all(
                  color: c.statusWarning.accent.withValues(alpha: 0.4),
                ),
              ),
              child: Text(
                'Jam operasional hari ini sudah lewat. Pilih tanggal besok atau hari lainnya.',
                style: CustomerTypeTokens.caption.copyWith(
                  color: c.textPrimary,
                ),
              ),
            )
          else
            GridView.builder(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 3,
                mainAxisSpacing: CustomerSpace.s2,
                crossAxisSpacing: CustomerSpace.s2,
                childAspectRatio: 2.3,
              ),
              itemCount: availableSlots.length,
              itemBuilder: (_, index) {
                final slot = availableSlots[index];
                final selected =
                    '${state.customHour}:${state.customMinute}' == slot;
                return WizardTimeSlotChip(
                  chipKey: ValueKey('wizard_slot_$slot'),
                  label: slot,
                  selected: selected,
                  onTap: () => onQuickTimeSelected(slot),
                );
              },
            ),
          const SizedBox(height: CustomerSpace.s3),
          Container(
            padding: const EdgeInsets.all(CustomerSpace.cardPad),
            decoration: BoxDecoration(
              color: c.surfaceSky,
              borderRadius: CustomerRadius.mdAll,
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(
                  PhosphorIconsRegular.info,
                  size: 18,
                  color: c.brandDeepBlue,
                ),
                const SizedBox(width: CustomerSpace.s2),
                Expanded(
                  child: Text(
                    'Menunggu konfirmasi jadwal. Waktu yang dipilih merupakan permintaan dan akan dikonfirmasi oleh penyedia jasa.',
                    style: CustomerTypeTokens.caption.copyWith(
                      color: c.textPrimary,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ],
    );
  }

  Future<void> _pickDate(BuildContext context) async {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final initial = state.scheduledDate.isBefore(today)
        ? today
        : state.scheduledDate;
    final picked = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: today,
      lastDate: today.add(const Duration(days: 90)),
    );
    if (picked != null) {
      onDateChanged(DateTime(picked.year, picked.month, picked.day));
    }
  }

  String _formatFullDate(DateTime date) {
    final month = BookingWizardState.monthNamesId[date.month - 1];
    return '${date.day} $month ${date.year}';
  }
}
