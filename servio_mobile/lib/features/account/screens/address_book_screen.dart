import 'package:flutter/material.dart';

import '../../../core/state/app_session_controller.dart';
import '../../../core/state/location_controller.dart';
import '../../../customer_ui/customer_ui.dart';
import '../../../shared/layouts/focused_page_scaffold.dart';
import '../widgets/address_book_section.dart';

/// Standalone Address Book screen (`L35`, `/profile/addresses`) fixing A10
/// where address management previously opened Edit Profile.
class AddressBookScreen extends StatelessWidget {
  const AddressBookScreen({
    super.key,
    required this.session,
    required this.locationController,
    this.selectAndReturn = false,
  });

  final AppSessionController session;
  final LocationController locationController;
  final bool selectAndReturn;

  @override
  Widget build(BuildContext context) {
    final c = context.customerColors;
    final user = session.currentUser;
    return FocusedPageScaffold(
      title: 'Alamat saya',
      subtitle: selectAndReturn ? 'Pilih alamat lalu kembali ke pesanan' : null,
      body: ColoredBox(
        color: c.surfacePage,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(
            CustomerSpace.formMargin,
            CustomerSpace.s3,
            CustomerSpace.formMargin,
            CustomerSpace.s8,
          ),
          children: [
            AddressBookSection(
              locationController: locationController,
              selectionMode: selectAndReturn,
              defaultRecipientName: user?.name,
              defaultPhone: user?.phone,
            ),
            if (selectAndReturn) ...[
              const SizedBox(height: CustomerSpace.s4),
              ListenableBuilder(
                listenable: locationController,
                builder: (context, _) {
                  final hasAddresses = locationController.savedAddresses.isNotEmpty;
                  return CustomerPrimaryButton(
                    label: 'Gunakan alamat ini',
                    onPressed: hasAddresses
                        ? () {
                            final activeId =
                                locationController.activeLocation.selectedAddressId;
                            final hasSelectedMatch = activeId != null &&
                                locationController.savedAddresses
                                    .any((a) => a.id == activeId);
                            if (!hasSelectedMatch) {
                              final preferred = locationController.savedAddresses
                                  .firstWhere(
                                    (a) => a.isDefault,
                                    orElse: () =>
                                        locationController.savedAddresses.first,
                                  );
                              locationController.selectAddress(preferred);
                            }
                            Navigator.of(context).maybePop(true);
                          }
                        : null,
                  );
                },
              ),
            ],
          ],
        ),
      ),
    );
  }
}
