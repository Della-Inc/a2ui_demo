import 'package:genui/genui.dart';

import 'confirmation_dialog.dart';

const _catalogId = 'a2ui.org:standard_catalog_0_8_0';

final Catalog appCatalog = Catalog(
  [
    ...CoreCatalogItems.asCatalog().items,
    confirmationDialog,
  ],
  catalogId: _catalogId,
);
