enum RequestTiming { urgent, scheduled }

enum RequestModality { atHome, online }

class RequestOrigin {
  const RequestOrigin.category() : preferredProviderName = null;

  const RequestOrigin.provider(this.preferredProviderName);

  final String? preferredProviderName;
}

class ScheduledWindow {
  const ScheduledWindow(this.day, this.window);

  final String day;
  final String window;
}

class RequestCategoryRules {
  const RequestCategoryRules({
    required this.name,
    required this.allowsUrgent,
    required this.modalities,
  });

  final String name;
  final bool allowsUrgent;
  final Set<RequestModality> modalities;

  bool get supportsScheduling => true;

  static RequestCategoryRules forName(String categoryName) => switch (categoryName) {
    'Clases particulares' => const RequestCategoryRules(
      name: 'Clases particulares',
      allowsUrgent: false,
      modalities: {RequestModality.atHome, RequestModality.online},
    ),
    _ => RequestCategoryRules(
      name: categoryName,
      allowsUrgent: true,
      modalities: const {RequestModality.atHome},
    ),
  };
}

class RequestDraft {
  RequestDraft({required this.category});

  factory RequestDraft.forCategory(String categoryName) =>
      RequestDraft(category: RequestCategoryRules.forName(categoryName));

  final RequestCategoryRules category;
  String description = '';
  RequestTiming? timing;
  ScheduledWindow? scheduledWindow;
  RequestModality? modality;
  String address = '';
  String arrivalInstructions = '';

  bool get needsAddress => modality == RequestModality.atHome;

  bool get canReview {
    final hasTiming = timing != null &&
        (timing != RequestTiming.scheduled || scheduledWindow != null);
    final hasModality = modality != null;
    final hasLocation = !needsAddress || address.trim().isNotEmpty;
    return description.trim().isNotEmpty && hasTiming && hasModality && hasLocation;
  }
}

/// Guarda únicamente el borrador visual de la sesión actual.
/// No representa una solicitud creada ni sincroniza información con el servidor.
class RequestDraftSession {
  static final Map<String, RequestDraftSnapshot> _snapshots = {};

  static RequestDraftSnapshot? read(String key) => _snapshots[key];

  static void save(String key, RequestDraftSnapshot snapshot) {
    _snapshots[key] = snapshot;
  }

  static void remove(String key) {
    _snapshots.remove(key);
  }

  static void clear() => _snapshots.clear();
}

class RequestDraftSnapshot {
  const RequestDraftSnapshot({
    required this.description,
    required this.detailOne,
    required this.detailTwo,
    required this.address,
    required this.arrivalInstructions,
    required this.recipientName,
    required this.recipientContact,
    required this.timing,
    required this.scheduledWindow,
    required this.modality,
    required this.hasSampleAttachment,
    required this.isForFamily,
  });

  final String description;
  final String detailOne;
  final String detailTwo;
  final String address;
  final String arrivalInstructions;
  final String recipientName;
  final String recipientContact;
  final RequestTiming? timing;
  final String? scheduledWindow;
  final RequestModality? modality;
  final bool hasSampleAttachment;
  final bool isForFamily;
}
