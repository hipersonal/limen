// GENERATED — do not edit.
// Data models for the Limen API.
// Source: apps/api OpenAPI schema (apps/flutter/openapi.json).
// Regenerate: npm run gen:api --workspace @workspace/flutter


/// Generated from the `LoginOut` OpenAPI schema.
class LoginOut {
  const LoginOut({
    required this.status,
    this.user,
  });

  final String status;
  final UserOut? user;

  factory LoginOut.fromJson(Map<String, dynamic> json) => LoginOut(
        status: json['status'] as String,
        user: json['user'] == null ? null : UserOut.fromJson(json['user'] as Map<String, dynamic>),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'status': status,
        if (user != null) 'user': user?.toJson(),
      };
}

/// Generated from the `UserOut` OpenAPI schema.
class UserOut {
  const UserOut({
    required this.id,
    required this.username,
    required this.email,
    required this.name,
    required this.isSuperuser,
    required this.totpEnabled,
    required this.dateJoined,
  });

  final int id;
  final String username;
  final String email;
  final String name;
  final bool isSuperuser;
  final bool totpEnabled;
  final DateTime dateJoined;

  factory UserOut.fromJson(Map<String, dynamic> json) => UserOut(
        id: json['id'] as int,
        username: json['username'] as String,
        email: json['email'] as String,
        name: json['name'] as String,
        isSuperuser: json['is_superuser'] as bool,
        totpEnabled: json['totp_enabled'] as bool,
        dateJoined: DateTime.parse(json['date_joined'] as String),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'username': username,
        'email': email,
        'name': name,
        'is_superuser': isSuperuser,
        'totp_enabled': totpEnabled,
        'date_joined': dateJoined.toIso8601String(),
      };
}

/// Generated from the `ErrorOut` OpenAPI schema.
class ErrorOut {
  const ErrorOut({
    required this.detail,
  });

  final String detail;

  factory ErrorOut.fromJson(Map<String, dynamic> json) => ErrorOut(
        detail: json['detail'] as String,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'detail': detail,
      };
}

/// Generated from the `LoginIn` OpenAPI schema.
class LoginIn {
  const LoginIn({
    required this.identifier,
    required this.password,
  });

  final String identifier;
  final String password;

  factory LoginIn.fromJson(Map<String, dynamic> json) => LoginIn(
        identifier: json['identifier'] as String,
        password: json['password'] as String,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'identifier': identifier,
        'password': password,
      };
}

/// Generated from the `MobileTokenOut` OpenAPI schema.
class MobileTokenOut {
  const MobileTokenOut({
    required this.accessToken,
    this.tokenType,
    required this.expiresAt,
    required this.user,
  });

  final String accessToken;
  final String? tokenType;
  final DateTime expiresAt;
  final UserOut user;

  factory MobileTokenOut.fromJson(Map<String, dynamic> json) => MobileTokenOut(
        accessToken: json['access_token'] as String,
        tokenType: json['token_type'] == null ? null : json['token_type'] as String,
        expiresAt: DateTime.parse(json['expires_at'] as String),
        user: UserOut.fromJson(json['user'] as Map<String, dynamic>),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'access_token': accessToken,
        if (tokenType != null) 'token_type': tokenType,
        'expires_at': expiresAt.toIso8601String(),
        'user': user.toJson(),
      };
}

/// Generated from the `MobileTokenListOut` OpenAPI schema.
class MobileTokenListOut {
  const MobileTokenListOut({
    required this.items,
  });

  final List<MobileTokenSummaryOut> items;

  factory MobileTokenListOut.fromJson(Map<String, dynamic> json) => MobileTokenListOut(
        items: (json['items'] as List<dynamic>).map((e) => MobileTokenSummaryOut.fromJson(e as Map<String, dynamic>)).toList(),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'items': items.map((e) => e.toJson()).toList(),
      };
}

/// Generated from the `MobileTokenSummaryOut` OpenAPI schema.
class MobileTokenSummaryOut {
  const MobileTokenSummaryOut({
    required this.id,
    required this.createdAt,
    required this.expiresAt,
    this.lastUsedAt,
    this.isCurrent,
  });

  final int id;
  final DateTime createdAt;
  final DateTime expiresAt;
  final DateTime? lastUsedAt;
  final bool? isCurrent;

  factory MobileTokenSummaryOut.fromJson(Map<String, dynamic> json) => MobileTokenSummaryOut(
        id: json['id'] as int,
        createdAt: DateTime.parse(json['created_at'] as String),
        expiresAt: DateTime.parse(json['expires_at'] as String),
        lastUsedAt: json['last_used_at'] == null ? null : DateTime.parse(json['last_used_at'] as String),
        isCurrent: json['is_current'] == null ? null : json['is_current'] as bool,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'created_at': createdAt.toIso8601String(),
        'expires_at': expiresAt.toIso8601String(),
        if (lastUsedAt != null) 'last_used_at': lastUsedAt?.toIso8601String(),
        if (isCurrent != null) 'is_current': isCurrent,
      };
}

/// Generated from the `SessionOut` OpenAPI schema.
class SessionOut {
  const SessionOut({
    required this.user,
  });

  final UserOut user;

  factory SessionOut.fromJson(Map<String, dynamic> json) => SessionOut(
        user: UserOut.fromJson(json['user'] as Map<String, dynamic>),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'user': user.toJson(),
      };
}

/// Generated from the `TotpVerifyIn` OpenAPI schema.
class TotpVerifyIn {
  const TotpVerifyIn({
    required this.code,
  });

  final String code;

  factory TotpVerifyIn.fromJson(Map<String, dynamic> json) => TotpVerifyIn(
        code: json['code'] as String,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'code': code,
      };
}

/// Generated from the `TotpSetupOut` OpenAPI schema.
class TotpSetupOut {
  const TotpSetupOut({
    required this.secret,
    required this.otpauthUri,
    required this.qrSvg,
  });

  final String secret;
  final String otpauthUri;
  final String qrSvg;

  factory TotpSetupOut.fromJson(Map<String, dynamic> json) => TotpSetupOut(
        secret: json['secret'] as String,
        otpauthUri: json['otpauth_uri'] as String,
        qrSvg: json['qr_svg'] as String,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'secret': secret,
        'otpauth_uri': otpauthUri,
        'qr_svg': qrSvg,
      };
}

/// Generated from the `MapOriginOut` OpenAPI schema.
class MapOriginOut {
  const MapOriginOut({
    this.point,
  });

  final MapOriginPoint? point;

  factory MapOriginOut.fromJson(Map<String, dynamic> json) => MapOriginOut(
        point: json['point'] == null ? null : MapOriginPoint.fromJson(json['point'] as Map<String, dynamic>),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        if (point != null) 'point': point?.toJson(),
      };
}

/// Generated from the `MapOriginPoint` OpenAPI schema.
class MapOriginPoint {
  const MapOriginPoint({
    required this.lng,
    required this.lat,
  });

  final double lng;
  final double lat;

  factory MapOriginPoint.fromJson(Map<String, dynamic> json) => MapOriginPoint(
        lng: json['lng'] as double,
        lat: json['lat'] as double,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'lng': lng,
        'lat': lat,
      };
}

/// Generated from the `InviteOut` OpenAPI schema.
class InviteOut {
  const InviteOut({
    required this.id,
    required this.email,
    required this.status,
    required this.createdAt,
    required this.expiresAt,
    this.usedByEmail,
  });

  final String id;
  final String email;
  final String status;
  final DateTime createdAt;
  final DateTime expiresAt;
  final String? usedByEmail;

  factory InviteOut.fromJson(Map<String, dynamic> json) => InviteOut(
        id: json['id'] as String,
        email: json['email'] as String,
        status: json['status'] as String,
        createdAt: DateTime.parse(json['created_at'] as String),
        expiresAt: DateTime.parse(json['expires_at'] as String),
        usedByEmail: json['used_by_email'] == null ? null : json['used_by_email'] as String,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'email': email,
        'status': status,
        'created_at': createdAt.toIso8601String(),
        'expires_at': expiresAt.toIso8601String(),
        if (usedByEmail != null) 'used_by_email': usedByEmail,
      };
}

/// Generated from the `MemberInviteListOut` OpenAPI schema.
class MemberInviteListOut {
  const MemberInviteListOut({
    required this.items,
    required this.usedInWindow,
    required this.limit,
  });

  final List<InviteOut> items;
  final int usedInWindow;
  final int limit;

  factory MemberInviteListOut.fromJson(Map<String, dynamic> json) => MemberInviteListOut(
        items: (json['items'] as List<dynamic>).map((e) => InviteOut.fromJson(e as Map<String, dynamic>)).toList(),
        usedInWindow: json['used_in_window'] as int,
        limit: json['limit'] as int,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'items': items.map((e) => e.toJson()).toList(),
        'used_in_window': usedInWindow,
        'limit': limit,
      };
}

/// Generated from the `InviteCreateOut` OpenAPI schema.
class InviteCreateOut {
  const InviteCreateOut({
    required this.id,
    required this.email,
    required this.token,
    required this.url,
    required this.expiresAt,
  });

  final String id;
  final String email;
  final String token;
  final String url;
  final DateTime expiresAt;

  factory InviteCreateOut.fromJson(Map<String, dynamic> json) => InviteCreateOut(
        id: json['id'] as String,
        email: json['email'] as String,
        token: json['token'] as String,
        url: json['url'] as String,
        expiresAt: DateTime.parse(json['expires_at'] as String),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'email': email,
        'token': token,
        'url': url,
        'expires_at': expiresAt.toIso8601String(),
      };
}

/// Generated from the `InviteCreateIn` OpenAPI schema.
class InviteCreateIn {
  const InviteCreateIn({
    this.email,
  });

  final String? email;

  factory InviteCreateIn.fromJson(Map<String, dynamic> json) => InviteCreateIn(
        email: json['email'] == null ? null : json['email'] as String,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        if (email != null) 'email': email,
      };
}

/// Generated from the `DashboardListingOut` OpenAPI schema.
class DashboardListingOut {
  const DashboardListingOut({
    required this.id,
    required this.title,
    required this.createdAt,
  });

  final int id;
  final String title;
  final DateTime createdAt;

  factory DashboardListingOut.fromJson(Map<String, dynamic> json) => DashboardListingOut(
        id: json['id'] as int,
        title: json['title'] as String,
        createdAt: DateTime.parse(json['created_at'] as String),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'title': title,
        'created_at': createdAt.toIso8601String(),
      };
}

/// Generated from the `DashboardOut` OpenAPI schema.
class DashboardOut {
  const DashboardOut({
    required this.users,
    required this.listings,
    required this.services,
    required this.invitations,
    required this.recentListings,
  });

  final int users;
  final int listings;
  final int services;
  final int invitations;
  final List<DashboardListingOut> recentListings;

  factory DashboardOut.fromJson(Map<String, dynamic> json) => DashboardOut(
        users: json['users'] as int,
        listings: json['listings'] as int,
        services: json['services'] as int,
        invitations: json['invitations'] as int,
        recentListings: (json['recent_listings'] as List<dynamic>).map((e) => DashboardListingOut.fromJson(e as Map<String, dynamic>)).toList(),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'users': users,
        'listings': listings,
        'services': services,
        'invitations': invitations,
        'recent_listings': recentListings.map((e) => e.toJson()).toList(),
      };
}

/// Generated from the `UserListOut` OpenAPI schema.
class UserListOut {
  const UserListOut({
    required this.items,
  });

  final List<UserOut> items;

  factory UserListOut.fromJson(Map<String, dynamic> json) => UserListOut(
        items: (json['items'] as List<dynamic>).map((e) => UserOut.fromJson(e as Map<String, dynamic>)).toList(),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'items': items.map((e) => e.toJson()).toList(),
      };
}

/// Generated from the `InviteListOut` OpenAPI schema.
class InviteListOut {
  const InviteListOut({
    required this.items,
  });

  final List<InviteOut> items;

  factory InviteListOut.fromJson(Map<String, dynamic> json) => InviteListOut(
        items: (json['items'] as List<dynamic>).map((e) => InviteOut.fromJson(e as Map<String, dynamic>)).toList(),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'items': items.map((e) => e.toJson()).toList(),
      };
}

/// Generated from the `RegisterValidateOut` OpenAPI schema.
class RegisterValidateOut {
  const RegisterValidateOut({
    required this.valid,
    this.email,
    this.reason,
  });

  final bool valid;
  final String? email;
  final String? reason;

  factory RegisterValidateOut.fromJson(Map<String, dynamic> json) => RegisterValidateOut(
        valid: json['valid'] as bool,
        email: json['email'] == null ? null : json['email'] as String,
        reason: json['reason'] == null ? null : json['reason'] as String,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'valid': valid,
        if (email != null) 'email': email,
        if (reason != null) 'reason': reason,
      };
}

/// Generated from the `RegisterIn` OpenAPI schema.
class RegisterIn {
  const RegisterIn({
    required this.token,
    required this.name,
    required this.email,
    required this.password,
  });

  final String token;
  final String name;
  final String email;
  final String password;

  factory RegisterIn.fromJson(Map<String, dynamic> json) => RegisterIn(
        token: json['token'] as String,
        name: json['name'] as String,
        email: json['email'] as String,
        password: json['password'] as String,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'token': token,
        'name': name,
        'email': email,
        'password': password,
      };
}

/// Generated from the `LayoutBlock` OpenAPI schema.
class LayoutBlock {
  const LayoutBlock({
    required this.id,
    this.visible,
    this.options,
    this.children,
  });

  final String id;
  final bool? visible;
  final Map<String, dynamic>? options;
  final List<LayoutBlock>? children;

  factory LayoutBlock.fromJson(Map<String, dynamic> json) => LayoutBlock(
        id: json['id'] as String,
        visible: json['visible'] == null ? null : json['visible'] as bool,
        options: json['options'] == null ? null : Map<String, dynamic>.from(json['options'] as Map),
        children: json['children'] == null ? null : (json['children'] as List<dynamic>).map((e) => LayoutBlock.fromJson(e as Map<String, dynamic>)).toList(),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        if (visible != null) 'visible': visible,
        if (options != null) 'options': options,
        if (children != null) 'children': children?.map((e) => e.toJson()).toList(),
      };
}

/// Generated from the `PublishedLayoutOut` OpenAPI schema.
class PublishedLayoutOut {
  const PublishedLayoutOut({
    required this.pageType,
    required this.blocks,
    this.publishedAt,
  });

  final String pageType;
  final List<LayoutBlock> blocks;
  final DateTime? publishedAt;

  factory PublishedLayoutOut.fromJson(Map<String, dynamic> json) => PublishedLayoutOut(
        pageType: json['page_type'] as String,
        blocks: (json['blocks'] as List<dynamic>).map((e) => LayoutBlock.fromJson(e as Map<String, dynamic>)).toList(),
        publishedAt: json['published_at'] == null ? null : DateTime.parse(json['published_at'] as String),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'page_type': pageType,
        'blocks': blocks.map((e) => e.toJson()).toList(),
        if (publishedAt != null) 'published_at': publishedAt?.toIso8601String(),
      };
}

/// Generated from the `LayoutDraftOut` OpenAPI schema.
class LayoutDraftOut {
  const LayoutDraftOut({
    required this.pageType,
    required this.blocks,
    required this.publishedBlocks,
    this.publishedAt,
    required this.updatedAt,
  });

  final String pageType;
  final List<LayoutBlock> blocks;
  final List<LayoutBlock> publishedBlocks;
  final DateTime? publishedAt;
  final DateTime updatedAt;

  factory LayoutDraftOut.fromJson(Map<String, dynamic> json) => LayoutDraftOut(
        pageType: json['page_type'] as String,
        blocks: (json['blocks'] as List<dynamic>).map((e) => LayoutBlock.fromJson(e as Map<String, dynamic>)).toList(),
        publishedBlocks: (json['published_blocks'] as List<dynamic>).map((e) => LayoutBlock.fromJson(e as Map<String, dynamic>)).toList(),
        publishedAt: json['published_at'] == null ? null : DateTime.parse(json['published_at'] as String),
        updatedAt: DateTime.parse(json['updated_at'] as String),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'page_type': pageType,
        'blocks': blocks.map((e) => e.toJson()).toList(),
        'published_blocks': publishedBlocks.map((e) => e.toJson()).toList(),
        if (publishedAt != null) 'published_at': publishedAt?.toIso8601String(),
        'updated_at': updatedAt.toIso8601String(),
      };
}

/// Generated from the `LayoutDraftIn` OpenAPI schema.
class LayoutDraftIn {
  const LayoutDraftIn({
    required this.blocks,
  });

  final List<LayoutBlock> blocks;

  factory LayoutDraftIn.fromJson(Map<String, dynamic> json) => LayoutDraftIn(
        blocks: (json['blocks'] as List<dynamic>).map((e) => LayoutBlock.fromJson(e as Map<String, dynamic>)).toList(),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'blocks': blocks.map((e) => e.toJson()).toList(),
      };
}

/// Generated from the `ListingImageOut` OpenAPI schema.
class ListingImageOut {
  const ListingImageOut({
    required this.id,
    required this.url,
    required this.width,
    required this.height,
  });

  final int id;
  final String url;
  final int width;
  final int height;

  factory ListingImageOut.fromJson(Map<String, dynamic> json) => ListingImageOut(
        id: json['id'] as int,
        url: json['url'] as String,
        width: json['width'] as int,
        height: json['height'] as int,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'url': url,
        'width': width,
        'height': height,
      };
}

/// Generated from the `ListingOut` OpenAPI schema.
class ListingOut {
  const ListingOut({
    required this.id,
    required this.title,
    required this.kind,
    required this.category,
    this.categories,
    required this.tags,
    required this.mode,
    this.price,
    required this.description,
    required this.availability,
    required this.pickup,
    this.serviceDetails,
    required this.city,
    this.lng,
    this.lat,
    this.locationRadiusM,
    required this.author,
    required this.authorId,
    required this.isPublished,
    this.ownerPaused,
    this.fulfillmentMode,
    this.transactionState,
    required this.images,
    required this.createdAt,
  });

  final int id;
  final String title;
  final String kind;
  final String category;
  final List<String>? categories;
  final List<String> tags;
  final String mode;
  final String? price;
  final String description;
  final String availability;
  final String pickup;
  final String? serviceDetails;
  final String city;
  final double? lng;
  final double? lat;
  final int? locationRadiusM;
  final String author;
  final int authorId;
  final bool isPublished;
  final bool? ownerPaused;
  final String? fulfillmentMode;
  final String? transactionState;
  final List<ListingImageOut> images;
  final DateTime createdAt;

  factory ListingOut.fromJson(Map<String, dynamic> json) => ListingOut(
        id: json['id'] as int,
        title: json['title'] as String,
        kind: json['kind'] as String,
        category: json['category'] as String,
        categories: json['categories'] == null ? null : (json['categories'] as List<dynamic>).map((e) => e as String).toList(),
        tags: (json['tags'] as List<dynamic>).map((e) => e as String).toList(),
        mode: json['mode'] as String,
        price: json['price'] == null ? null : json['price'] as String,
        description: json['description'] as String,
        availability: json['availability'] as String,
        pickup: json['pickup'] as String,
        serviceDetails: json['service_details'] == null ? null : json['service_details'] as String,
        city: json['city'] as String,
        lng: json['lng'] == null ? null : json['lng'] as double,
        lat: json['lat'] == null ? null : json['lat'] as double,
        locationRadiusM: json['location_radius_m'] == null ? null : json['location_radius_m'] as int,
        author: json['author'] as String,
        authorId: json['author_id'] as int,
        isPublished: json['is_published'] as bool,
        ownerPaused: json['owner_paused'] == null ? null : json['owner_paused'] as bool,
        fulfillmentMode: json['fulfillment_mode'] == null ? null : json['fulfillment_mode'] as String,
        transactionState: json['transaction_state'] == null ? null : json['transaction_state'] as String,
        images: (json['images'] as List<dynamic>).map((e) => ListingImageOut.fromJson(e as Map<String, dynamic>)).toList(),
        createdAt: DateTime.parse(json['created_at'] as String),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'title': title,
        'kind': kind,
        'category': category,
        if (categories != null) 'categories': categories?.map((e) => e).toList(),
        'tags': tags.map((e) => e).toList(),
        'mode': mode,
        if (price != null) 'price': price,
        'description': description,
        'availability': availability,
        'pickup': pickup,
        if (serviceDetails != null) 'service_details': serviceDetails,
        'city': city,
        if (lng != null) 'lng': lng,
        if (lat != null) 'lat': lat,
        if (locationRadiusM != null) 'location_radius_m': locationRadiusM,
        'author': author,
        'author_id': authorId,
        'is_published': isPublished,
        if (ownerPaused != null) 'owner_paused': ownerPaused,
        if (fulfillmentMode != null) 'fulfillment_mode': fulfillmentMode,
        if (transactionState != null) 'transaction_state': transactionState,
        'images': images.map((e) => e.toJson()).toList(),
        'created_at': createdAt.toIso8601String(),
      };
}

/// Generated from the `ListingIn` OpenAPI schema.
class ListingIn {
  const ListingIn({
    required this.title,
    this.kind,
    required this.category,
    this.categories,
    this.tags,
    required this.mode,
    this.price,
    this.description,
    required this.availability,
    this.fulfillmentMode,
    this.pickup,
    this.serviceDetails,
    this.city,
    this.lng,
    this.lat,
  });

  final String title;
  final String? kind;
  final String category;
  final List<String>? categories;
  final List<String>? tags;
  final String mode;
  final String? price;
  final String? description;
  final String availability;
  final String? fulfillmentMode;
  final String? pickup;
  final String? serviceDetails;
  final String? city;
  final double? lng;
  final double? lat;

  factory ListingIn.fromJson(Map<String, dynamic> json) => ListingIn(
        title: json['title'] as String,
        kind: json['kind'] == null ? null : json['kind'] as String,
        category: json['category'] as String,
        categories: json['categories'] == null ? null : (json['categories'] as List<dynamic>).map((e) => e as String).toList(),
        tags: json['tags'] == null ? null : (json['tags'] as List<dynamic>).map((e) => e as String).toList(),
        mode: json['mode'] as String,
        price: json['price'] == null ? null : json['price'] as String,
        description: json['description'] == null ? null : json['description'] as String,
        availability: json['availability'] as String,
        fulfillmentMode: json['fulfillment_mode'] == null ? null : json['fulfillment_mode'] as String,
        pickup: json['pickup'] == null ? null : json['pickup'] as String,
        serviceDetails: json['service_details'] == null ? null : json['service_details'] as String,
        city: json['city'] == null ? null : json['city'] as String,
        lng: json['lng'] == null ? null : json['lng'] as double,
        lat: json['lat'] == null ? null : json['lat'] as double,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'title': title,
        if (kind != null) 'kind': kind,
        'category': category,
        if (categories != null) 'categories': categories?.map((e) => e).toList(),
        if (tags != null) 'tags': tags?.map((e) => e).toList(),
        'mode': mode,
        if (price != null) 'price': price,
        if (description != null) 'description': description,
        'availability': availability,
        if (fulfillmentMode != null) 'fulfillment_mode': fulfillmentMode,
        if (pickup != null) 'pickup': pickup,
        if (serviceDetails != null) 'service_details': serviceDetails,
        if (city != null) 'city': city,
        if (lng != null) 'lng': lng,
        if (lat != null) 'lat': lat,
      };
}

/// Generated from the `ListingEditIn` OpenAPI schema.
class ListingEditIn {
  const ListingEditIn({
    required this.title,
    this.kind,
    required this.category,
    this.categories,
    this.tags,
    required this.mode,
    this.price,
    this.description,
    required this.availability,
    this.fulfillmentMode,
    this.pickup,
    this.serviceDetails,
    this.city,
    this.lng,
    this.lat,
    required this.photoOrder,
  });

  final String title;
  final String? kind;
  final String category;
  final List<String>? categories;
  final List<String>? tags;
  final String mode;
  final String? price;
  final String? description;
  final String availability;
  final String? fulfillmentMode;
  final String? pickup;
  final String? serviceDetails;
  final String? city;
  final double? lng;
  final double? lat;
  final String photoOrder;

  factory ListingEditIn.fromJson(Map<String, dynamic> json) => ListingEditIn(
        title: json['title'] as String,
        kind: json['kind'] == null ? null : json['kind'] as String,
        category: json['category'] as String,
        categories: json['categories'] == null ? null : (json['categories'] as List<dynamic>).map((e) => e as String).toList(),
        tags: json['tags'] == null ? null : (json['tags'] as List<dynamic>).map((e) => e as String).toList(),
        mode: json['mode'] as String,
        price: json['price'] == null ? null : json['price'] as String,
        description: json['description'] == null ? null : json['description'] as String,
        availability: json['availability'] as String,
        fulfillmentMode: json['fulfillment_mode'] == null ? null : json['fulfillment_mode'] as String,
        pickup: json['pickup'] == null ? null : json['pickup'] as String,
        serviceDetails: json['service_details'] == null ? null : json['service_details'] as String,
        city: json['city'] == null ? null : json['city'] as String,
        lng: json['lng'] == null ? null : json['lng'] as double,
        lat: json['lat'] == null ? null : json['lat'] as double,
        photoOrder: json['photo_order'] as String,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'title': title,
        if (kind != null) 'kind': kind,
        'category': category,
        if (categories != null) 'categories': categories?.map((e) => e).toList(),
        if (tags != null) 'tags': tags?.map((e) => e).toList(),
        'mode': mode,
        if (price != null) 'price': price,
        if (description != null) 'description': description,
        'availability': availability,
        if (fulfillmentMode != null) 'fulfillment_mode': fulfillmentMode,
        if (pickup != null) 'pickup': pickup,
        if (serviceDetails != null) 'service_details': serviceDetails,
        if (city != null) 'city': city,
        if (lng != null) 'lng': lng,
        if (lat != null) 'lat': lat,
        'photo_order': photoOrder,
      };
}

/// Generated from the `ListingLocationIn` OpenAPI schema.
class ListingLocationIn {
  const ListingLocationIn({
    required this.city,
    this.lng,
    this.lat,
  });

  final String city;
  final double? lng;
  final double? lat;

  factory ListingLocationIn.fromJson(Map<String, dynamic> json) => ListingLocationIn(
        city: json['city'] as String,
        lng: json['lng'] == null ? null : json['lng'] as double,
        lat: json['lat'] == null ? null : json['lat'] as double,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'city': city,
        if (lng != null) 'lng': lng,
        if (lat != null) 'lat': lat,
      };
}

/// Generated from the `ListingAvailabilityIn` OpenAPI schema.
class ListingAvailabilityIn {
  const ListingAvailabilityIn({
    required this.paused,
  });

  final bool paused;

  factory ListingAvailabilityIn.fromJson(Map<String, dynamic> json) => ListingAvailabilityIn(
        paused: json['paused'] as bool,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'paused': paused,
      };
}

/// Generated from the `ListingPageOut` OpenAPI schema.
class ListingPageOut {
  const ListingPageOut({
    required this.items,
    required this.total,
    required this.limit,
    required this.offset,
    this.nextOffset,
  });

  final List<ListingOut> items;
  final int total;
  final int limit;
  final int offset;
  final int? nextOffset;

  factory ListingPageOut.fromJson(Map<String, dynamic> json) => ListingPageOut(
        items: (json['items'] as List<dynamic>).map((e) => ListingOut.fromJson(e as Map<String, dynamic>)).toList(),
        total: json['total'] as int,
        limit: json['limit'] as int,
        offset: json['offset'] as int,
        nextOffset: json['next_offset'] == null ? null : json['next_offset'] as int,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'items': items.map((e) => e.toJson()).toList(),
        'total': total,
        'limit': limit,
        'offset': offset,
        if (nextOffset != null) 'next_offset': nextOffset,
      };
}

/// Generated from the `ListingDensityOut` OpenAPI schema.
class ListingDensityOut {
  const ListingDensityOut({
    required this.items,
  });

  final List<ListingDensityPointOut> items;

  factory ListingDensityOut.fromJson(Map<String, dynamic> json) => ListingDensityOut(
        items: (json['items'] as List<dynamic>).map((e) => ListingDensityPointOut.fromJson(e as Map<String, dynamic>)).toList(),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'items': items.map((e) => e.toJson()).toList(),
      };
}

/// Generated from the `ListingDensityPointOut` OpenAPI schema.
class ListingDensityPointOut {
  const ListingDensityPointOut({
    required this.lng,
    required this.lat,
    required this.count,
  });

  final double lng;
  final double lat;
  final int count;

  factory ListingDensityPointOut.fromJson(Map<String, dynamic> json) => ListingDensityPointOut(
        lng: json['lng'] as double,
        lat: json['lat'] as double,
        count: json['count'] as int,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'lng': lng,
        'lat': lat,
        'count': count,
      };
}

/// Generated from the `ListingCategoryOut` OpenAPI schema.
class ListingCategoryOut {
  const ListingCategoryOut({
    required this.slug,
    required this.nameEs,
    required this.nameEn,
    required this.icon,
    required this.position,
    required this.isActive,
    required this.listingCount,
    required this.tags,
  });

  final String slug;
  final String nameEs;
  final String nameEn;
  final String icon;
  final int position;
  final bool isActive;
  final int listingCount;
  final List<String> tags;

  factory ListingCategoryOut.fromJson(Map<String, dynamic> json) => ListingCategoryOut(
        slug: json['slug'] as String,
        nameEs: json['name_es'] as String,
        nameEn: json['name_en'] as String,
        icon: json['icon'] as String,
        position: json['position'] as int,
        isActive: json['is_active'] as bool,
        listingCount: json['listing_count'] as int,
        tags: (json['tags'] as List<dynamic>).map((e) => e as String).toList(),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'slug': slug,
        'name_es': nameEs,
        'name_en': nameEn,
        'icon': icon,
        'position': position,
        'is_active': isActive,
        'listing_count': listingCount,
        'tags': tags.map((e) => e).toList(),
      };
}

/// Generated from the `ListingCategoryCatalogIn` OpenAPI schema.
class ListingCategoryCatalogIn {
  const ListingCategoryCatalogIn({
    required this.categories,
  });

  final List<ListingCategoryIn> categories;

  factory ListingCategoryCatalogIn.fromJson(Map<String, dynamic> json) => ListingCategoryCatalogIn(
        categories: (json['categories'] as List<dynamic>).map((e) => ListingCategoryIn.fromJson(e as Map<String, dynamic>)).toList(),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'categories': categories.map((e) => e.toJson()).toList(),
      };
}

/// Generated from the `ListingCategoryIn` OpenAPI schema.
class ListingCategoryIn {
  const ListingCategoryIn({
    required this.slug,
    required this.nameEs,
    required this.nameEn,
    required this.icon,
    required this.position,
    this.isActive,
  });

  final String slug;
  final String nameEs;
  final String nameEn;
  final String icon;
  final int position;
  final bool? isActive;

  factory ListingCategoryIn.fromJson(Map<String, dynamic> json) => ListingCategoryIn(
        slug: json['slug'] as String,
        nameEs: json['name_es'] as String,
        nameEn: json['name_en'] as String,
        icon: json['icon'] as String,
        position: json['position'] as int,
        isActive: json['is_active'] == null ? null : json['is_active'] as bool,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'slug': slug,
        'name_es': nameEs,
        'name_en': nameEn,
        'icon': icon,
        'position': position,
        if (isActive != null) 'is_active': isActive,
      };
}

/// Generated from the `SellerOut` OpenAPI schema.
class SellerOut {
  const SellerOut({
    required this.id,
    required this.name,
    required this.listings,
  });

  final int id;
  final String name;
  final List<ListingOut> listings;

  factory SellerOut.fromJson(Map<String, dynamic> json) => SellerOut(
        id: json['id'] as int,
        name: json['name'] as String,
        listings: (json['listings'] as List<dynamic>).map((e) => ListingOut.fromJson(e as Map<String, dynamic>)).toList(),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'name': name,
        'listings': listings.map((e) => e.toJson()).toList(),
      };
}

/// Generated from the `FavoriteStateOut` OpenAPI schema.
class FavoriteStateOut {
  const FavoriteStateOut({
    required this.saved,
  });

  final bool saved;

  factory FavoriteStateOut.fromJson(Map<String, dynamic> json) => FavoriteStateOut(
        saved: json['saved'] as bool,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'saved': saved,
      };
}

/// Generated from the `MemberBlockOut` OpenAPI schema.
class MemberBlockOut {
  const MemberBlockOut({
    required this.id,
    required this.blockedId,
    required this.blockedName,
    required this.createdAt,
  });

  final int id;
  final int blockedId;
  final String blockedName;
  final DateTime createdAt;

  factory MemberBlockOut.fromJson(Map<String, dynamic> json) => MemberBlockOut(
        id: json['id'] as int,
        blockedId: json['blocked_id'] as int,
        blockedName: json['blocked_name'] as String,
        createdAt: DateTime.parse(json['created_at'] as String),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'blocked_id': blockedId,
        'blocked_name': blockedName,
        'created_at': createdAt.toIso8601String(),
      };
}

/// Generated from the `MemberBlockPageOut` OpenAPI schema.
class MemberBlockPageOut {
  const MemberBlockPageOut({
    required this.items,
    required this.offset,
    required this.limit,
    this.nextOffset,
  });

  final List<MemberBlockOut> items;
  final int offset;
  final int limit;
  final int? nextOffset;

  factory MemberBlockPageOut.fromJson(Map<String, dynamic> json) => MemberBlockPageOut(
        items: (json['items'] as List<dynamic>).map((e) => MemberBlockOut.fromJson(e as Map<String, dynamic>)).toList(),
        offset: json['offset'] as int,
        limit: json['limit'] as int,
        nextOffset: json['next_offset'] == null ? null : json['next_offset'] as int,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'items': items.map((e) => e.toJson()).toList(),
        'offset': offset,
        'limit': limit,
        if (nextOffset != null) 'next_offset': nextOffset,
      };
}

/// Generated from the `MemberBlockStateOut` OpenAPI schema.
class MemberBlockStateOut {
  const MemberBlockStateOut({
    required this.blocked,
  });

  final bool blocked;

  factory MemberBlockStateOut.fromJson(Map<String, dynamic> json) => MemberBlockStateOut(
        blocked: json['blocked'] as bool,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'blocked': blocked,
      };
}

/// Generated from the `MarketNeedOut` OpenAPI schema.
class MarketNeedOut {
  const MarketNeedOut({
    required this.id,
    required this.title,
    required this.description,
    required this.kind,
    this.mode,
    required this.category,
    required this.tags,
    required this.city,
    this.lng,
    this.lat,
    this.locationRadiusM,
    required this.radiusKm,
    required this.status,
    required this.expiresAt,
    required this.createdAt,
    required this.ownerId,
    required this.owner,
  });

  final int id;
  final String title;
  final String description;
  final String kind;
  final String? mode;
  final String category;
  final List<String> tags;
  final String city;
  final double? lng;
  final double? lat;
  final int? locationRadiusM;
  final int radiusKm;
  final String status;
  final DateTime expiresAt;
  final DateTime createdAt;
  final int ownerId;
  final String owner;

  factory MarketNeedOut.fromJson(Map<String, dynamic> json) => MarketNeedOut(
        id: json['id'] as int,
        title: json['title'] as String,
        description: json['description'] as String,
        kind: json['kind'] as String,
        mode: json['mode'] == null ? null : json['mode'] as String,
        category: json['category'] as String,
        tags: (json['tags'] as List<dynamic>).map((e) => e as String).toList(),
        city: json['city'] as String,
        lng: json['lng'] == null ? null : json['lng'] as double,
        lat: json['lat'] == null ? null : json['lat'] as double,
        locationRadiusM: json['location_radius_m'] == null ? null : json['location_radius_m'] as int,
        radiusKm: json['radius_km'] as int,
        status: json['status'] as String,
        expiresAt: DateTime.parse(json['expires_at'] as String),
        createdAt: DateTime.parse(json['created_at'] as String),
        ownerId: json['owner_id'] as int,
        owner: json['owner'] as String,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'title': title,
        'description': description,
        'kind': kind,
        if (mode != null) 'mode': mode,
        'category': category,
        'tags': tags.map((e) => e).toList(),
        'city': city,
        if (lng != null) 'lng': lng,
        if (lat != null) 'lat': lat,
        if (locationRadiusM != null) 'location_radius_m': locationRadiusM,
        'radius_km': radiusKm,
        'status': status,
        'expires_at': expiresAt.toIso8601String(),
        'created_at': createdAt.toIso8601String(),
        'owner_id': ownerId,
        'owner': owner,
      };
}

/// Generated from the `MarketNeedIn` OpenAPI schema.
class MarketNeedIn {
  const MarketNeedIn({
    required this.title,
    this.description,
    this.kind,
    this.mode,
    required this.category,
    this.tags,
    this.city,
    this.lng,
    this.lat,
    this.radiusKm,
    this.expiresInDays,
  });

  final String title;
  final String? description;
  final String? kind;
  final String? mode;
  final String category;
  final List<String>? tags;
  final String? city;
  final double? lng;
  final double? lat;
  final int? radiusKm;
  final int? expiresInDays;

  factory MarketNeedIn.fromJson(Map<String, dynamic> json) => MarketNeedIn(
        title: json['title'] as String,
        description: json['description'] == null ? null : json['description'] as String,
        kind: json['kind'] == null ? null : json['kind'] as String,
        mode: json['mode'] == null ? null : json['mode'] as String,
        category: json['category'] as String,
        tags: json['tags'] == null ? null : (json['tags'] as List<dynamic>).map((e) => e as String).toList(),
        city: json['city'] == null ? null : json['city'] as String,
        lng: json['lng'] == null ? null : json['lng'] as double,
        lat: json['lat'] == null ? null : json['lat'] as double,
        radiusKm: json['radius_km'] == null ? null : json['radius_km'] as int,
        expiresInDays: json['expires_in_days'] == null ? null : json['expires_in_days'] as int,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'title': title,
        if (description != null) 'description': description,
        if (kind != null) 'kind': kind,
        if (mode != null) 'mode': mode,
        'category': category,
        if (tags != null) 'tags': tags?.map((e) => e).toList(),
        if (city != null) 'city': city,
        if (lng != null) 'lng': lng,
        if (lat != null) 'lat': lat,
        if (radiusKm != null) 'radius_km': radiusKm,
        if (expiresInDays != null) 'expires_in_days': expiresInDays,
      };
}

/// Generated from the `MarketNeedPageOut` OpenAPI schema.
class MarketNeedPageOut {
  const MarketNeedPageOut({
    required this.items,
    required this.offset,
    required this.limit,
    this.nextOffset,
  });

  final List<MarketNeedOut> items;
  final int offset;
  final int limit;
  final int? nextOffset;

  factory MarketNeedPageOut.fromJson(Map<String, dynamic> json) => MarketNeedPageOut(
        items: (json['items'] as List<dynamic>).map((e) => MarketNeedOut.fromJson(e as Map<String, dynamic>)).toList(),
        offset: json['offset'] as int,
        limit: json['limit'] as int,
        nextOffset: json['next_offset'] == null ? null : json['next_offset'] as int,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'items': items.map((e) => e.toJson()).toList(),
        'offset': offset,
        'limit': limit,
        if (nextOffset != null) 'next_offset': nextOffset,
      };
}

/// Generated from the `MessageReportOut` OpenAPI schema.
class MessageReportOut {
  const MessageReportOut({
    required this.id,
    required this.targetType,
    required this.messageId,
    required this.messageBody,
    required this.senderName,
    required this.recipientName,
    required this.reporter,
    required this.reason,
    required this.details,
    required this.status,
    this.reviewer,
    required this.createdAt,
    this.reviewedAt,
    required this.messageHiddenByReport,
    required this.reviews,
  });

  final int id;
  final String targetType;
  final int messageId;
  final String messageBody;
  final String senderName;
  final String recipientName;
  final String reporter;
  final String reason;
  final String details;
  final String status;
  final String? reviewer;
  final DateTime createdAt;
  final DateTime? reviewedAt;
  final bool messageHiddenByReport;
  final List<MessageReportReviewOut> reviews;

  factory MessageReportOut.fromJson(Map<String, dynamic> json) => MessageReportOut(
        id: json['id'] as int,
        targetType: json['target_type'] as String,
        messageId: json['message_id'] as int,
        messageBody: json['message_body'] as String,
        senderName: json['sender_name'] as String,
        recipientName: json['recipient_name'] as String,
        reporter: json['reporter'] as String,
        reason: json['reason'] as String,
        details: json['details'] as String,
        status: json['status'] as String,
        reviewer: json['reviewer'] == null ? null : json['reviewer'] as String,
        createdAt: DateTime.parse(json['created_at'] as String),
        reviewedAt: json['reviewed_at'] == null ? null : DateTime.parse(json['reviewed_at'] as String),
        messageHiddenByReport: json['message_hidden_by_report'] as bool,
        reviews: (json['reviews'] as List<dynamic>).map((e) => MessageReportReviewOut.fromJson(e as Map<String, dynamic>)).toList(),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'target_type': targetType,
        'message_id': messageId,
        'message_body': messageBody,
        'sender_name': senderName,
        'recipient_name': recipientName,
        'reporter': reporter,
        'reason': reason,
        'details': details,
        'status': status,
        if (reviewer != null) 'reviewer': reviewer,
        'created_at': createdAt.toIso8601String(),
        if (reviewedAt != null) 'reviewed_at': reviewedAt?.toIso8601String(),
        'message_hidden_by_report': messageHiddenByReport,
        'reviews': reviews.map((e) => e.toJson()).toList(),
      };
}

/// Generated from the `MessageReportPageOut` OpenAPI schema.
class MessageReportPageOut {
  const MessageReportPageOut({
    required this.items,
    required this.offset,
    required this.limit,
    this.nextOffset,
  });

  final List<MessageReportOut> items;
  final int offset;
  final int limit;
  final int? nextOffset;

  factory MessageReportPageOut.fromJson(Map<String, dynamic> json) => MessageReportPageOut(
        items: (json['items'] as List<dynamic>).map((e) => MessageReportOut.fromJson(e as Map<String, dynamic>)).toList(),
        offset: json['offset'] as int,
        limit: json['limit'] as int,
        nextOffset: json['next_offset'] == null ? null : json['next_offset'] as int,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'items': items.map((e) => e.toJson()).toList(),
        'offset': offset,
        'limit': limit,
        if (nextOffset != null) 'next_offset': nextOffset,
      };
}

/// Generated from the `MessageReportReviewOut` OpenAPI schema.
class MessageReportReviewOut {
  const MessageReportReviewOut({
    required this.id,
    required this.reviewer,
    required this.action,
    required this.createdAt,
  });

  final int id;
  final String reviewer;
  final String action;
  final DateTime createdAt;

  factory MessageReportReviewOut.fromJson(Map<String, dynamic> json) => MessageReportReviewOut(
        id: json['id'] as int,
        reviewer: json['reviewer'] as String,
        action: json['action'] as String,
        createdAt: DateTime.parse(json['created_at'] as String),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'reviewer': reviewer,
        'action': action,
        'created_at': createdAt.toIso8601String(),
      };
}

/// Generated from the `MessageReportReviewIn` OpenAPI schema.
class MessageReportReviewIn {
  const MessageReportReviewIn({
    required this.action,
  });

  final String action;

  factory MessageReportReviewIn.fromJson(Map<String, dynamic> json) => MessageReportReviewIn(
        action: json['action'] as String,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'action': action,
      };
}

/// Generated from the `MemberCapacityOut` OpenAPI schema.
class MemberCapacityOut {
  const MemberCapacityOut({
    required this.id,
    required this.title,
    required this.description,
    required this.kind,
    this.mode,
    required this.category,
    required this.tags,
    required this.city,
    this.lng,
    this.lat,
    required this.radiusKm,
    required this.isActive,
    required this.createdAt,
  });

  final int id;
  final String title;
  final String description;
  final String kind;
  final String? mode;
  final String category;
  final List<String> tags;
  final String city;
  final double? lng;
  final double? lat;
  final int radiusKm;
  final bool isActive;
  final DateTime createdAt;

  factory MemberCapacityOut.fromJson(Map<String, dynamic> json) => MemberCapacityOut(
        id: json['id'] as int,
        title: json['title'] as String,
        description: json['description'] as String,
        kind: json['kind'] as String,
        mode: json['mode'] == null ? null : json['mode'] as String,
        category: json['category'] as String,
        tags: (json['tags'] as List<dynamic>).map((e) => e as String).toList(),
        city: json['city'] as String,
        lng: json['lng'] == null ? null : json['lng'] as double,
        lat: json['lat'] == null ? null : json['lat'] as double,
        radiusKm: json['radius_km'] as int,
        isActive: json['is_active'] as bool,
        createdAt: DateTime.parse(json['created_at'] as String),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'title': title,
        'description': description,
        'kind': kind,
        if (mode != null) 'mode': mode,
        'category': category,
        'tags': tags.map((e) => e).toList(),
        'city': city,
        if (lng != null) 'lng': lng,
        if (lat != null) 'lat': lat,
        'radius_km': radiusKm,
        'is_active': isActive,
        'created_at': createdAt.toIso8601String(),
      };
}

/// Generated from the `MemberCapacityIn` OpenAPI schema.
class MemberCapacityIn {
  const MemberCapacityIn({
    required this.title,
    this.description,
    this.kind,
    this.mode,
    required this.category,
    this.tags,
    this.city,
    this.lng,
    this.lat,
    this.radiusKm,
    this.isActive,
  });

  final String title;
  final String? description;
  final String? kind;
  final String? mode;
  final String category;
  final List<String>? tags;
  final String? city;
  final double? lng;
  final double? lat;
  final int? radiusKm;
  final bool? isActive;

  factory MemberCapacityIn.fromJson(Map<String, dynamic> json) => MemberCapacityIn(
        title: json['title'] as String,
        description: json['description'] == null ? null : json['description'] as String,
        kind: json['kind'] == null ? null : json['kind'] as String,
        mode: json['mode'] == null ? null : json['mode'] as String,
        category: json['category'] as String,
        tags: json['tags'] == null ? null : (json['tags'] as List<dynamic>).map((e) => e as String).toList(),
        city: json['city'] == null ? null : json['city'] as String,
        lng: json['lng'] == null ? null : json['lng'] as double,
        lat: json['lat'] == null ? null : json['lat'] as double,
        radiusKm: json['radius_km'] == null ? null : json['radius_km'] as int,
        isActive: json['is_active'] == null ? null : json['is_active'] as bool,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'title': title,
        if (description != null) 'description': description,
        if (kind != null) 'kind': kind,
        if (mode != null) 'mode': mode,
        'category': category,
        if (tags != null) 'tags': tags?.map((e) => e).toList(),
        if (city != null) 'city': city,
        if (lng != null) 'lng': lng,
        if (lat != null) 'lat': lat,
        if (radiusKm != null) 'radius_km': radiusKm,
        if (isActive != null) 'is_active': isActive,
      };
}

/// Generated from the `MemberCapacityPageOut` OpenAPI schema.
class MemberCapacityPageOut {
  const MemberCapacityPageOut({
    required this.items,
    required this.offset,
    required this.limit,
    this.nextOffset,
  });

  final List<MemberCapacityOut> items;
  final int offset;
  final int limit;
  final int? nextOffset;

  factory MemberCapacityPageOut.fromJson(Map<String, dynamic> json) => MemberCapacityPageOut(
        items: (json['items'] as List<dynamic>).map((e) => MemberCapacityOut.fromJson(e as Map<String, dynamic>)).toList(),
        offset: json['offset'] as int,
        limit: json['limit'] as int,
        nextOffset: json['next_offset'] == null ? null : json['next_offset'] as int,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'items': items.map((e) => e.toJson()).toList(),
        'offset': offset,
        'limit': limit,
        if (nextOffset != null) 'next_offset': nextOffset,
      };
}

/// Generated from the `MemberCapacityStatusIn` OpenAPI schema.
class MemberCapacityStatusIn {
  const MemberCapacityStatusIn({
    required this.isActive,
  });

  final bool isActive;

  factory MemberCapacityStatusIn.fromJson(Map<String, dynamic> json) => MemberCapacityStatusIn(
        isActive: json['is_active'] as bool,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'is_active': isActive,
      };
}

/// Generated from the `MarketInterestOut` OpenAPI schema.
class MarketInterestOut {
  const MarketInterestOut({
    required this.id,
    required this.kind,
    this.mode,
    required this.category,
    required this.tags,
    required this.city,
    this.lng,
    this.lat,
    required this.radiusKm,
    required this.isActive,
    required this.createdAt,
  });

  final int id;
  final String kind;
  final String? mode;
  final String category;
  final List<String> tags;
  final String city;
  final double? lng;
  final double? lat;
  final int radiusKm;
  final bool isActive;
  final DateTime createdAt;

  factory MarketInterestOut.fromJson(Map<String, dynamic> json) => MarketInterestOut(
        id: json['id'] as int,
        kind: json['kind'] as String,
        mode: json['mode'] == null ? null : json['mode'] as String,
        category: json['category'] as String,
        tags: (json['tags'] as List<dynamic>).map((e) => e as String).toList(),
        city: json['city'] as String,
        lng: json['lng'] == null ? null : json['lng'] as double,
        lat: json['lat'] == null ? null : json['lat'] as double,
        radiusKm: json['radius_km'] as int,
        isActive: json['is_active'] as bool,
        createdAt: DateTime.parse(json['created_at'] as String),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'kind': kind,
        if (mode != null) 'mode': mode,
        'category': category,
        'tags': tags.map((e) => e).toList(),
        'city': city,
        if (lng != null) 'lng': lng,
        if (lat != null) 'lat': lat,
        'radius_km': radiusKm,
        'is_active': isActive,
        'created_at': createdAt.toIso8601String(),
      };
}

/// Generated from the `MarketInterestIn` OpenAPI schema.
class MarketInterestIn {
  const MarketInterestIn({
    this.kind,
    this.mode,
    required this.category,
    this.tags,
    this.city,
    this.lng,
    this.lat,
    this.radiusKm,
    this.isActive,
  });

  final String? kind;
  final String? mode;
  final String category;
  final List<String>? tags;
  final String? city;
  final double? lng;
  final double? lat;
  final int? radiusKm;
  final bool? isActive;

  factory MarketInterestIn.fromJson(Map<String, dynamic> json) => MarketInterestIn(
        kind: json['kind'] == null ? null : json['kind'] as String,
        mode: json['mode'] == null ? null : json['mode'] as String,
        category: json['category'] as String,
        tags: json['tags'] == null ? null : (json['tags'] as List<dynamic>).map((e) => e as String).toList(),
        city: json['city'] == null ? null : json['city'] as String,
        lng: json['lng'] == null ? null : json['lng'] as double,
        lat: json['lat'] == null ? null : json['lat'] as double,
        radiusKm: json['radius_km'] == null ? null : json['radius_km'] as int,
        isActive: json['is_active'] == null ? null : json['is_active'] as bool,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        if (kind != null) 'kind': kind,
        if (mode != null) 'mode': mode,
        'category': category,
        if (tags != null) 'tags': tags?.map((e) => e).toList(),
        if (city != null) 'city': city,
        if (lng != null) 'lng': lng,
        if (lat != null) 'lat': lat,
        if (radiusKm != null) 'radius_km': radiusKm,
        if (isActive != null) 'is_active': isActive,
      };
}

/// Generated from the `MarketInterestPageOut` OpenAPI schema.
class MarketInterestPageOut {
  const MarketInterestPageOut({
    required this.items,
    required this.offset,
    required this.limit,
    this.nextOffset,
  });

  final List<MarketInterestOut> items;
  final int offset;
  final int limit;
  final int? nextOffset;

  factory MarketInterestPageOut.fromJson(Map<String, dynamic> json) => MarketInterestPageOut(
        items: (json['items'] as List<dynamic>).map((e) => MarketInterestOut.fromJson(e as Map<String, dynamic>)).toList(),
        offset: json['offset'] as int,
        limit: json['limit'] as int,
        nextOffset: json['next_offset'] == null ? null : json['next_offset'] as int,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'items': items.map((e) => e.toJson()).toList(),
        'offset': offset,
        'limit': limit,
        if (nextOffset != null) 'next_offset': nextOffset,
      };
}

/// Generated from the `MarketInterestStatusIn` OpenAPI schema.
class MarketInterestStatusIn {
  const MarketInterestStatusIn({
    required this.isActive,
  });

  final bool isActive;

  factory MarketInterestStatusIn.fromJson(Map<String, dynamic> json) => MarketInterestStatusIn(
        isActive: json['is_active'] as bool,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'is_active': isActive,
      };
}

/// Generated from the `OpportunityPreferenceOut` OpenAPI schema.
class OpportunityPreferenceOut {
  const OpportunityPreferenceOut({
    required this.receiveListingMatches,
    required this.receiveOffers,
    required this.receiveCommunityOffers,
    required this.communityOfferRadiusKm,
  });

  final bool receiveListingMatches;
  final bool receiveOffers;
  final bool receiveCommunityOffers;
  final int communityOfferRadiusKm;

  factory OpportunityPreferenceOut.fromJson(Map<String, dynamic> json) => OpportunityPreferenceOut(
        receiveListingMatches: json['receive_listing_matches'] as bool,
        receiveOffers: json['receive_offers'] as bool,
        receiveCommunityOffers: json['receive_community_offers'] as bool,
        communityOfferRadiusKm: json['community_offer_radius_km'] as int,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'receive_listing_matches': receiveListingMatches,
        'receive_offers': receiveOffers,
        'receive_community_offers': receiveCommunityOffers,
        'community_offer_radius_km': communityOfferRadiusKm,
      };
}

/// Generated from the `OpportunityPreferenceIn` OpenAPI schema.
class OpportunityPreferenceIn {
  const OpportunityPreferenceIn({
    required this.receiveListingMatches,
    this.receiveOffers,
    this.receiveCommunityOffers,
    this.communityOfferRadiusKm,
  });

  final bool receiveListingMatches;
  final bool? receiveOffers;
  final bool? receiveCommunityOffers;
  final int? communityOfferRadiusKm;

  factory OpportunityPreferenceIn.fromJson(Map<String, dynamic> json) => OpportunityPreferenceIn(
        receiveListingMatches: json['receive_listing_matches'] as bool,
        receiveOffers: json['receive_offers'] == null ? null : json['receive_offers'] as bool,
        receiveCommunityOffers: json['receive_community_offers'] == null ? null : json['receive_community_offers'] as bool,
        communityOfferRadiusKm: json['community_offer_radius_km'] == null ? null : json['community_offer_radius_km'] as int,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'receive_listing_matches': receiveListingMatches,
        if (receiveOffers != null) 'receive_offers': receiveOffers,
        if (receiveCommunityOffers != null) 'receive_community_offers': receiveCommunityOffers,
        if (communityOfferRadiusKm != null) 'community_offer_radius_km': communityOfferRadiusKm,
      };
}

/// Generated from the `OpportunityNoticeOut` OpenAPI schema.
class OpportunityNoticeOut {
  const OpportunityNoticeOut({
    required this.id,
    required this.needId,
    required this.title,
    required this.description,
    required this.kind,
    this.mode,
    required this.category,
    required this.tags,
    required this.city,
    this.lng,
    this.lat,
    this.locationRadiusM,
    required this.radiusKm,
    required this.ownerId,
    required this.owner,
    required this.createdAt,
    this.readAt,
    this.isCommunityOffer,
  });

  final int id;
  final int needId;
  final String title;
  final String description;
  final String kind;
  final String? mode;
  final String category;
  final List<String> tags;
  final String city;
  final double? lng;
  final double? lat;
  final int? locationRadiusM;
  final int radiusKm;
  final int ownerId;
  final String owner;
  final DateTime createdAt;
  final DateTime? readAt;
  final bool? isCommunityOffer;

  factory OpportunityNoticeOut.fromJson(Map<String, dynamic> json) => OpportunityNoticeOut(
        id: json['id'] as int,
        needId: json['need_id'] as int,
        title: json['title'] as String,
        description: json['description'] as String,
        kind: json['kind'] as String,
        mode: json['mode'] == null ? null : json['mode'] as String,
        category: json['category'] as String,
        tags: (json['tags'] as List<dynamic>).map((e) => e as String).toList(),
        city: json['city'] as String,
        lng: json['lng'] == null ? null : json['lng'] as double,
        lat: json['lat'] == null ? null : json['lat'] as double,
        locationRadiusM: json['location_radius_m'] == null ? null : json['location_radius_m'] as int,
        radiusKm: json['radius_km'] as int,
        ownerId: json['owner_id'] as int,
        owner: json['owner'] as String,
        createdAt: DateTime.parse(json['created_at'] as String),
        readAt: json['read_at'] == null ? null : DateTime.parse(json['read_at'] as String),
        isCommunityOffer: json['is_community_offer'] == null ? null : json['is_community_offer'] as bool,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'need_id': needId,
        'title': title,
        'description': description,
        'kind': kind,
        if (mode != null) 'mode': mode,
        'category': category,
        'tags': tags.map((e) => e).toList(),
        'city': city,
        if (lng != null) 'lng': lng,
        if (lat != null) 'lat': lat,
        if (locationRadiusM != null) 'location_radius_m': locationRadiusM,
        'radius_km': radiusKm,
        'owner_id': ownerId,
        'owner': owner,
        'created_at': createdAt.toIso8601String(),
        if (readAt != null) 'read_at': readAt?.toIso8601String(),
        if (isCommunityOffer != null) 'is_community_offer': isCommunityOffer,
      };
}

/// Generated from the `OfferNoticeOut` OpenAPI schema.
class OfferNoticeOut {
  const OfferNoticeOut({
    required this.id,
    required this.listingId,
    required this.title,
    required this.description,
    required this.kind,
    this.mode,
    required this.category,
    required this.tags,
    required this.city,
    this.lng,
    this.lat,
    this.locationRadiusM,
    required this.ownerId,
    required this.owner,
    required this.createdAt,
    this.readAt,
    this.isCommunityOffer,
  });

  final int id;
  final int listingId;
  final String title;
  final String description;
  final String kind;
  final String? mode;
  final String category;
  final List<String> tags;
  final String city;
  final double? lng;
  final double? lat;
  final int? locationRadiusM;
  final int ownerId;
  final String owner;
  final DateTime createdAt;
  final DateTime? readAt;
  final bool? isCommunityOffer;

  factory OfferNoticeOut.fromJson(Map<String, dynamic> json) => OfferNoticeOut(
        id: json['id'] as int,
        listingId: json['listing_id'] as int,
        title: json['title'] as String,
        description: json['description'] as String,
        kind: json['kind'] as String,
        mode: json['mode'] == null ? null : json['mode'] as String,
        category: json['category'] as String,
        tags: (json['tags'] as List<dynamic>).map((e) => e as String).toList(),
        city: json['city'] as String,
        lng: json['lng'] == null ? null : json['lng'] as double,
        lat: json['lat'] == null ? null : json['lat'] as double,
        locationRadiusM: json['location_radius_m'] == null ? null : json['location_radius_m'] as int,
        ownerId: json['owner_id'] as int,
        owner: json['owner'] as String,
        createdAt: DateTime.parse(json['created_at'] as String),
        readAt: json['read_at'] == null ? null : DateTime.parse(json['read_at'] as String),
        isCommunityOffer: json['is_community_offer'] == null ? null : json['is_community_offer'] as bool,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'listing_id': listingId,
        'title': title,
        'description': description,
        'kind': kind,
        if (mode != null) 'mode': mode,
        'category': category,
        'tags': tags.map((e) => e).toList(),
        'city': city,
        if (lng != null) 'lng': lng,
        if (lat != null) 'lat': lat,
        if (locationRadiusM != null) 'location_radius_m': locationRadiusM,
        'owner_id': ownerId,
        'owner': owner,
        'created_at': createdAt.toIso8601String(),
        if (readAt != null) 'read_at': readAt?.toIso8601String(),
        if (isCommunityOffer != null) 'is_community_offer': isCommunityOffer,
      };
}

/// Generated from the `OpportunityReadOut` OpenAPI schema.
class OpportunityReadOut {
  const OpportunityReadOut({
    required this.read,
  });

  final bool read;

  factory OpportunityReadOut.fromJson(Map<String, dynamic> json) => OpportunityReadOut(
        read: json['read'] as bool,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'read': read,
      };
}

/// Generated from the `OpportunityMessageOut` OpenAPI schema.
class OpportunityMessageOut {
  const OpportunityMessageOut({
    required this.id,
    required this.needId,
    required this.needTitle,
    required this.senderId,
    required this.recipientId,
    required this.sender,
    required this.recipient,
    required this.body,
    this.readAt,
    required this.createdAt,
  });

  final int id;
  final int needId;
  final String needTitle;
  final int senderId;
  final int recipientId;
  final String sender;
  final String recipient;
  final String body;
  final DateTime? readAt;
  final DateTime createdAt;

  factory OpportunityMessageOut.fromJson(Map<String, dynamic> json) => OpportunityMessageOut(
        id: json['id'] as int,
        needId: json['need_id'] as int,
        needTitle: json['need_title'] as String,
        senderId: json['sender_id'] as int,
        recipientId: json['recipient_id'] as int,
        sender: json['sender'] as String,
        recipient: json['recipient'] as String,
        body: json['body'] as String,
        readAt: json['read_at'] == null ? null : DateTime.parse(json['read_at'] as String),
        createdAt: DateTime.parse(json['created_at'] as String),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'need_id': needId,
        'need_title': needTitle,
        'sender_id': senderId,
        'recipient_id': recipientId,
        'sender': sender,
        'recipient': recipient,
        'body': body,
        if (readAt != null) 'read_at': readAt?.toIso8601String(),
        'created_at': createdAt.toIso8601String(),
      };
}

/// Generated from the `MessageIn` OpenAPI schema.
class MessageIn {
  const MessageIn({
    required this.body,
    this.replyTo,
  });

  final String body;
  final int? replyTo;

  factory MessageIn.fromJson(Map<String, dynamic> json) => MessageIn(
        body: json['body'] as String,
        replyTo: json['reply_to'] == null ? null : json['reply_to'] as int,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'body': body,
        if (replyTo != null) 'reply_to': replyTo,
      };
}

/// Generated from the `OpportunityMessageReadIn` OpenAPI schema.
class OpportunityMessageReadIn {
  const OpportunityMessageReadIn({
    required this.throughId,
  });

  final int throughId;

  factory OpportunityMessageReadIn.fromJson(Map<String, dynamic> json) => OpportunityMessageReadIn(
        throughId: json['through_id'] as int,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'through_id': throughId,
      };
}

/// Generated from the `UnreadMessageCountOut` OpenAPI schema.
class UnreadMessageCountOut {
  const UnreadMessageCountOut({
    required this.messages,
  });

  final int messages;

  factory UnreadMessageCountOut.fromJson(Map<String, dynamic> json) => UnreadMessageCountOut(
        messages: json['messages'] as int,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'messages': messages,
      };
}

/// Generated from the `MessageOut` OpenAPI schema.
class MessageOut {
  const MessageOut({
    required this.id,
    this.listingId,
    this.listingOwnerId,
    this.listingMode,
    required this.listingTitle,
    required this.senderId,
    required this.sender,
    required this.recipient,
    required this.body,
    required this.createdAt,
    this.readAt,
  });

  final int id;
  final int? listingId;
  final int? listingOwnerId;
  final String? listingMode;
  final String listingTitle;
  final int senderId;
  final String sender;
  final String recipient;
  final String body;
  final DateTime createdAt;
  final DateTime? readAt;

  factory MessageOut.fromJson(Map<String, dynamic> json) => MessageOut(
        id: json['id'] as int,
        listingId: json['listing_id'] == null ? null : json['listing_id'] as int,
        listingOwnerId: json['listing_owner_id'] == null ? null : json['listing_owner_id'] as int,
        listingMode: json['listing_mode'] == null ? null : json['listing_mode'] as String,
        listingTitle: json['listing_title'] as String,
        senderId: json['sender_id'] as int,
        sender: json['sender'] as String,
        recipient: json['recipient'] as String,
        body: json['body'] as String,
        createdAt: DateTime.parse(json['created_at'] as String),
        readAt: json['read_at'] == null ? null : DateTime.parse(json['read_at'] as String),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        if (listingId != null) 'listing_id': listingId,
        if (listingOwnerId != null) 'listing_owner_id': listingOwnerId,
        if (listingMode != null) 'listing_mode': listingMode,
        'listing_title': listingTitle,
        'sender_id': senderId,
        'sender': sender,
        'recipient': recipient,
        'body': body,
        'created_at': createdAt.toIso8601String(),
        if (readAt != null) 'read_at': readAt?.toIso8601String(),
      };
}

/// Generated from the `MessageConversationOut` OpenAPI schema.
class MessageConversationOut {
  const MessageConversationOut({
    required this.participantId,
    required this.participant,
    this.lastMessage,
    required this.lastActivityAt,
    required this.lastActivityKind,
    required this.lastActivityBody,
    required this.lastActivityListingTitle,
    this.lastActivityNeedId,
    this.lastActivityNeedTitle,
    required this.unreadCount,
  });

  final int participantId;
  final String participant;
  final MessageOut? lastMessage;
  final DateTime lastActivityAt;
  final String lastActivityKind;
  final String lastActivityBody;
  final String lastActivityListingTitle;
  final int? lastActivityNeedId;
  final String? lastActivityNeedTitle;
  final int unreadCount;

  factory MessageConversationOut.fromJson(Map<String, dynamic> json) => MessageConversationOut(
        participantId: json['participant_id'] as int,
        participant: json['participant'] as String,
        lastMessage: json['last_message'] == null ? null : MessageOut.fromJson(json['last_message'] as Map<String, dynamic>),
        lastActivityAt: DateTime.parse(json['last_activity_at'] as String),
        lastActivityKind: json['last_activity_kind'] as String,
        lastActivityBody: json['last_activity_body'] as String,
        lastActivityListingTitle: json['last_activity_listing_title'] as String,
        lastActivityNeedId: json['last_activity_need_id'] == null ? null : json['last_activity_need_id'] as int,
        lastActivityNeedTitle: json['last_activity_need_title'] == null ? null : json['last_activity_need_title'] as String,
        unreadCount: json['unread_count'] as int,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'participant_id': participantId,
        'participant': participant,
        if (lastMessage != null) 'last_message': lastMessage?.toJson(),
        'last_activity_at': lastActivityAt.toIso8601String(),
        'last_activity_kind': lastActivityKind,
        'last_activity_body': lastActivityBody,
        'last_activity_listing_title': lastActivityListingTitle,
        if (lastActivityNeedId != null) 'last_activity_need_id': lastActivityNeedId,
        if (lastActivityNeedTitle != null) 'last_activity_need_title': lastActivityNeedTitle,
        'unread_count': unreadCount,
      };
}

/// Generated from the `MessageConversationListOut` OpenAPI schema.
class MessageConversationListOut {
  const MessageConversationListOut({
    required this.items,
    required this.hasMore,
    this.nextOffset,
  });

  final List<MessageConversationOut> items;
  final bool hasMore;
  final int? nextOffset;

  factory MessageConversationListOut.fromJson(Map<String, dynamic> json) => MessageConversationListOut(
        items: (json['items'] as List<dynamic>).map((e) => MessageConversationOut.fromJson(e as Map<String, dynamic>)).toList(),
        hasMore: json['has_more'] as bool,
        nextOffset: json['next_offset'] == null ? null : json['next_offset'] as int,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'items': items.map((e) => e.toJson()).toList(),
        'has_more': hasMore,
        if (nextOffset != null) 'next_offset': nextOffset,
      };
}

/// Generated from the `MessageConversationPageOut` OpenAPI schema.
class MessageConversationPageOut {
  const MessageConversationPageOut({
    required this.items,
    required this.hasMore,
    this.nextBeforeId,
  });

  final List<MessageOut> items;
  final bool hasMore;
  final int? nextBeforeId;

  factory MessageConversationPageOut.fromJson(Map<String, dynamic> json) => MessageConversationPageOut(
        items: (json['items'] as List<dynamic>).map((e) => MessageOut.fromJson(e as Map<String, dynamic>)).toList(),
        hasMore: json['has_more'] as bool,
        nextBeforeId: json['next_before_id'] == null ? null : json['next_before_id'] as int,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'items': items.map((e) => e.toJson()).toList(),
        'has_more': hasMore,
        if (nextBeforeId != null) 'next_before_id': nextBeforeId,
      };
}

/// Generated from the `OpportunityMessagePageOut` OpenAPI schema.
class OpportunityMessagePageOut {
  const OpportunityMessagePageOut({
    required this.items,
    required this.hasMore,
    this.nextBeforeId,
  });

  final List<OpportunityMessageOut> items;
  final bool hasMore;
  final int? nextBeforeId;

  factory OpportunityMessagePageOut.fromJson(Map<String, dynamic> json) => OpportunityMessagePageOut(
        items: (json['items'] as List<dynamic>).map((e) => OpportunityMessageOut.fromJson(e as Map<String, dynamic>)).toList(),
        hasMore: json['has_more'] as bool,
        nextBeforeId: json['next_before_id'] == null ? null : json['next_before_id'] as int,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'items': items.map((e) => e.toJson()).toList(),
        'has_more': hasMore,
        if (nextBeforeId != null) 'next_before_id': nextBeforeId,
      };
}

/// Generated from the `MessageReadOut` OpenAPI schema.
class MessageReadOut {
  const MessageReadOut({
    required this.read,
  });

  final bool read;

  factory MessageReadOut.fromJson(Map<String, dynamic> json) => MessageReadOut(
        read: json['read'] as bool,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'read': read,
      };
}

/// Generated from the `MessageReportIn` OpenAPI schema.
class MessageReportIn {
  const MessageReportIn({
    required this.reason,
    this.details,
  });

  final String reason;
  final String? details;

  factory MessageReportIn.fromJson(Map<String, dynamic> json) => MessageReportIn(
        reason: json['reason'] as String,
        details: json['details'] == null ? null : json['details'] as String,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'reason': reason,
        if (details != null) 'details': details,
      };
}

/// Generated from the `BarterEventOut` OpenAPI schema.
class BarterEventOut {
  const BarterEventOut({
    required this.id,
    this.actorId,
    required this.actor,
    required this.action,
    required this.fromStatus,
    required this.toStatus,
    this.offerId,
    required this.createdAt,
    this.readAt,
  });

  final int id;
  final int? actorId;
  final String actor;
  final String action;
  final String fromStatus;
  final String toStatus;
  final int? offerId;
  final DateTime createdAt;
  final DateTime? readAt;

  factory BarterEventOut.fromJson(Map<String, dynamic> json) => BarterEventOut(
        id: json['id'] as int,
        actorId: json['actor_id'] == null ? null : json['actor_id'] as int,
        actor: json['actor'] as String,
        action: json['action'] as String,
        fromStatus: json['from_status'] as String,
        toStatus: json['to_status'] as String,
        offerId: json['offer_id'] == null ? null : json['offer_id'] as int,
        createdAt: DateTime.parse(json['created_at'] as String),
        readAt: json['read_at'] == null ? null : DateTime.parse(json['read_at'] as String),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        if (actorId != null) 'actor_id': actorId,
        'actor': actor,
        'action': action,
        'from_status': fromStatus,
        'to_status': toStatus,
        if (offerId != null) 'offer_id': offerId,
        'created_at': createdAt.toIso8601String(),
        if (readAt != null) 'read_at': readAt?.toIso8601String(),
      };
}

/// Generated from the `BarterMessageOut` OpenAPI schema.
class BarterMessageOut {
  const BarterMessageOut({
    required this.id,
    required this.senderId,
    required this.sender,
    required this.body,
    required this.createdAt,
    this.readAt,
  });

  final int id;
  final int senderId;
  final String sender;
  final String body;
  final DateTime createdAt;
  final DateTime? readAt;

  factory BarterMessageOut.fromJson(Map<String, dynamic> json) => BarterMessageOut(
        id: json['id'] as int,
        senderId: json['sender_id'] as int,
        sender: json['sender'] as String,
        body: json['body'] as String,
        createdAt: DateTime.parse(json['created_at'] as String),
        readAt: json['read_at'] == null ? null : DateTime.parse(json['read_at'] as String),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'sender_id': senderId,
        'sender': sender,
        'body': body,
        'created_at': createdAt.toIso8601String(),
        if (readAt != null) 'read_at': readAt?.toIso8601String(),
      };
}

/// Generated from the `BarterOfferOut` OpenAPI schema.
class BarterOfferOut {
  const BarterOfferOut({
    required this.id,
    required this.proposedById,
    required this.proposedBy,
    this.offeredListingId,
    required this.offeredTitle,
    required this.status,
    required this.createdAt,
  });

  final int id;
  final int proposedById;
  final String proposedBy;
  final int? offeredListingId;
  final String offeredTitle;
  final String status;
  final DateTime createdAt;

  factory BarterOfferOut.fromJson(Map<String, dynamic> json) => BarterOfferOut(
        id: json['id'] as int,
        proposedById: json['proposed_by_id'] as int,
        proposedBy: json['proposed_by'] as String,
        offeredListingId: json['offered_listing_id'] == null ? null : json['offered_listing_id'] as int,
        offeredTitle: json['offered_title'] as String,
        status: json['status'] as String,
        createdAt: DateTime.parse(json['created_at'] as String),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'proposed_by_id': proposedById,
        'proposed_by': proposedBy,
        if (offeredListingId != null) 'offered_listing_id': offeredListingId,
        'offered_title': offeredTitle,
        'status': status,
        'created_at': createdAt.toIso8601String(),
      };
}

/// Generated from the `BarterTransactionOut` OpenAPI schema.
class BarterTransactionOut {
  const BarterTransactionOut({
    required this.id,
    this.targetListingId,
    required this.targetTitle,
    required this.requesterId,
    required this.requester,
    required this.listingOwnerId,
    required this.listingOwner,
    required this.status,
    required this.requesterConfirmed,
    required this.ownerConfirmed,
    required this.offers,
    required this.events,
    required this.messages,
    required this.createdAt,
    required this.updatedAt,
  });

  final int id;
  final int? targetListingId;
  final String targetTitle;
  final int requesterId;
  final String requester;
  final int listingOwnerId;
  final String listingOwner;
  final String status;
  final bool requesterConfirmed;
  final bool ownerConfirmed;
  final List<BarterOfferOut> offers;
  final List<BarterEventOut> events;
  final List<BarterMessageOut> messages;
  final DateTime createdAt;
  final DateTime updatedAt;

  factory BarterTransactionOut.fromJson(Map<String, dynamic> json) => BarterTransactionOut(
        id: json['id'] as int,
        targetListingId: json['target_listing_id'] == null ? null : json['target_listing_id'] as int,
        targetTitle: json['target_title'] as String,
        requesterId: json['requester_id'] as int,
        requester: json['requester'] as String,
        listingOwnerId: json['listing_owner_id'] as int,
        listingOwner: json['listing_owner'] as String,
        status: json['status'] as String,
        requesterConfirmed: json['requester_confirmed'] as bool,
        ownerConfirmed: json['owner_confirmed'] as bool,
        offers: (json['offers'] as List<dynamic>).map((e) => BarterOfferOut.fromJson(e as Map<String, dynamic>)).toList(),
        events: (json['events'] as List<dynamic>).map((e) => BarterEventOut.fromJson(e as Map<String, dynamic>)).toList(),
        messages: (json['messages'] as List<dynamic>).map((e) => BarterMessageOut.fromJson(e as Map<String, dynamic>)).toList(),
        createdAt: DateTime.parse(json['created_at'] as String),
        updatedAt: DateTime.parse(json['updated_at'] as String),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        if (targetListingId != null) 'target_listing_id': targetListingId,
        'target_title': targetTitle,
        'requester_id': requesterId,
        'requester': requester,
        'listing_owner_id': listingOwnerId,
        'listing_owner': listingOwner,
        'status': status,
        'requester_confirmed': requesterConfirmed,
        'owner_confirmed': ownerConfirmed,
        'offers': offers.map((e) => e.toJson()).toList(),
        'events': events.map((e) => e.toJson()).toList(),
        'messages': messages.map((e) => e.toJson()).toList(),
        'created_at': createdAt.toIso8601String(),
        'updated_at': updatedAt.toIso8601String(),
      };
}

/// Generated from the `BarterTransactionPageOut` OpenAPI schema.
class BarterTransactionPageOut {
  const BarterTransactionPageOut({
    required this.items,
    required this.offset,
    required this.limit,
    this.nextOffset,
  });

  final List<BarterTransactionOut> items;
  final int offset;
  final int limit;
  final int? nextOffset;

  factory BarterTransactionPageOut.fromJson(Map<String, dynamic> json) => BarterTransactionPageOut(
        items: (json['items'] as List<dynamic>).map((e) => BarterTransactionOut.fromJson(e as Map<String, dynamic>)).toList(),
        offset: json['offset'] as int,
        limit: json['limit'] as int,
        nextOffset: json['next_offset'] == null ? null : json['next_offset'] as int,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'items': items.map((e) => e.toJson()).toList(),
        'offset': offset,
        'limit': limit,
        if (nextOffset != null) 'next_offset': nextOffset,
      };
}

/// Generated from the `BarterListingOut` OpenAPI schema.
class BarterListingOut {
  const BarterListingOut({
    required this.id,
    required this.title,
  });

  final int id;
  final String title;

  factory BarterListingOut.fromJson(Map<String, dynamic> json) => BarterListingOut(
        id: json['id'] as int,
        title: json['title'] as String,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'title': title,
      };
}

/// Generated from the `BarterProposalIn` OpenAPI schema.
class BarterProposalIn {
  const BarterProposalIn({
    required this.offeredListingId,
  });

  final int offeredListingId;

  factory BarterProposalIn.fromJson(Map<String, dynamic> json) => BarterProposalIn(
        offeredListingId: json['offered_listing_id'] as int,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'offered_listing_id': offeredListingId,
      };
}

/// Generated from the `BarterActionIn` OpenAPI schema.
class BarterActionIn {
  const BarterActionIn({
    this.offeredListingId,
  });

  final int? offeredListingId;

  factory BarterActionIn.fromJson(Map<String, dynamic> json) => BarterActionIn(
        offeredListingId: json['offered_listing_id'] == null ? null : json['offered_listing_id'] as int,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        if (offeredListingId != null) 'offered_listing_id': offeredListingId,
      };
}

/// Generated from the `BarterMessageIn` OpenAPI schema.
class BarterMessageIn {
  const BarterMessageIn({
    required this.body,
  });

  final String body;

  factory BarterMessageIn.fromJson(Map<String, dynamic> json) => BarterMessageIn(
        body: json['body'] as String,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'body': body,
      };
}

/// Generated from the `ListingTransactionEventOut` OpenAPI schema.
class ListingTransactionEventOut {
  const ListingTransactionEventOut({
    required this.id,
    this.actorId,
    required this.actor,
    required this.action,
    required this.createdAt,
    this.readAt,
  });

  final int id;
  final int? actorId;
  final String actor;
  final String action;
  final DateTime createdAt;
  final DateTime? readAt;

  factory ListingTransactionEventOut.fromJson(Map<String, dynamic> json) => ListingTransactionEventOut(
        id: json['id'] as int,
        actorId: json['actor_id'] == null ? null : json['actor_id'] as int,
        actor: json['actor'] as String,
        action: json['action'] as String,
        createdAt: DateTime.parse(json['created_at'] as String),
        readAt: json['read_at'] == null ? null : DateTime.parse(json['read_at'] as String),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        if (actorId != null) 'actor_id': actorId,
        'actor': actor,
        'action': action,
        'created_at': createdAt.toIso8601String(),
        if (readAt != null) 'read_at': readAt?.toIso8601String(),
      };
}

/// Generated from the `ListingTransactionOut` OpenAPI schema.
class ListingTransactionOut {
  const ListingTransactionOut({
    required this.id,
    this.listingId,
    required this.listingTitle,
    required this.fulfillmentMode,
    required this.sellerId,
    required this.seller,
    required this.buyerId,
    required this.buyer,
    required this.status,
    required this.sellerConfirmed,
    required this.buyerConfirmed,
    required this.events,
    required this.createdAt,
    required this.updatedAt,
  });

  final int id;
  final int? listingId;
  final String listingTitle;
  final String fulfillmentMode;
  final int sellerId;
  final String seller;
  final int buyerId;
  final String buyer;
  final String status;
  final bool sellerConfirmed;
  final bool buyerConfirmed;
  final List<ListingTransactionEventOut> events;
  final DateTime createdAt;
  final DateTime updatedAt;

  factory ListingTransactionOut.fromJson(Map<String, dynamic> json) => ListingTransactionOut(
        id: json['id'] as int,
        listingId: json['listing_id'] == null ? null : json['listing_id'] as int,
        listingTitle: json['listing_title'] as String,
        fulfillmentMode: json['fulfillment_mode'] as String,
        sellerId: json['seller_id'] as int,
        seller: json['seller'] as String,
        buyerId: json['buyer_id'] as int,
        buyer: json['buyer'] as String,
        status: json['status'] as String,
        sellerConfirmed: json['seller_confirmed'] as bool,
        buyerConfirmed: json['buyer_confirmed'] as bool,
        events: (json['events'] as List<dynamic>).map((e) => ListingTransactionEventOut.fromJson(e as Map<String, dynamic>)).toList(),
        createdAt: DateTime.parse(json['created_at'] as String),
        updatedAt: DateTime.parse(json['updated_at'] as String),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        if (listingId != null) 'listing_id': listingId,
        'listing_title': listingTitle,
        'fulfillment_mode': fulfillmentMode,
        'seller_id': sellerId,
        'seller': seller,
        'buyer_id': buyerId,
        'buyer': buyer,
        'status': status,
        'seller_confirmed': sellerConfirmed,
        'buyer_confirmed': buyerConfirmed,
        'events': events.map((e) => e.toJson()).toList(),
        'created_at': createdAt.toIso8601String(),
        'updated_at': updatedAt.toIso8601String(),
      };
}

/// Generated from the `ListingTransactionPageOut` OpenAPI schema.
class ListingTransactionPageOut {
  const ListingTransactionPageOut({
    required this.items,
    required this.offset,
    required this.limit,
    this.nextOffset,
  });

  final List<ListingTransactionOut> items;
  final int offset;
  final int limit;
  final int? nextOffset;

  factory ListingTransactionPageOut.fromJson(Map<String, dynamic> json) => ListingTransactionPageOut(
        items: (json['items'] as List<dynamic>).map((e) => ListingTransactionOut.fromJson(e as Map<String, dynamic>)).toList(),
        offset: json['offset'] as int,
        limit: json['limit'] as int,
        nextOffset: json['next_offset'] == null ? null : json['next_offset'] as int,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'items': items.map((e) => e.toJson()).toList(),
        'offset': offset,
        'limit': limit,
        if (nextOffset != null) 'next_offset': nextOffset,
      };
}

/// Generated from the `ListingTransactionCreateIn` OpenAPI schema.
class ListingTransactionCreateIn {
  const ListingTransactionCreateIn({
    required this.buyerId,
  });

  final int buyerId;

  factory ListingTransactionCreateIn.fromJson(Map<String, dynamic> json) => ListingTransactionCreateIn(
        buyerId: json['buyer_id'] as int,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'buyer_id': buyerId,
      };
}

/// Generated from the `ListingTransactionActionIn` OpenAPI schema.
class ListingTransactionActionIn {
  const ListingTransactionActionIn({
    required this.action,
  });

  final String action;

  factory ListingTransactionActionIn.fromJson(Map<String, dynamic> json) => ListingTransactionActionIn(
        action: json['action'] as String,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'action': action,
      };
}

/// Generated from the `ListingReportOut` OpenAPI schema.
class ListingReportOut {
  const ListingReportOut({
    required this.id,
    required this.listingId,
    required this.listingTitle,
    required this.listingOwnerName,
    required this.reporterId,
    required this.reporter,
    required this.reason,
    required this.details,
    required this.status,
    this.reviewer,
    required this.createdAt,
    this.reviewedAt,
    required this.listingHiddenByReport,
    required this.reviews,
  });

  final int id;
  final int listingId;
  final String listingTitle;
  final String listingOwnerName;
  final int reporterId;
  final String reporter;
  final String reason;
  final String details;
  final String status;
  final String? reviewer;
  final DateTime createdAt;
  final DateTime? reviewedAt;
  final bool listingHiddenByReport;
  final List<ListingReportReviewOut> reviews;

  factory ListingReportOut.fromJson(Map<String, dynamic> json) => ListingReportOut(
        id: json['id'] as int,
        listingId: json['listing_id'] as int,
        listingTitle: json['listing_title'] as String,
        listingOwnerName: json['listing_owner_name'] as String,
        reporterId: json['reporter_id'] as int,
        reporter: json['reporter'] as String,
        reason: json['reason'] as String,
        details: json['details'] as String,
        status: json['status'] as String,
        reviewer: json['reviewer'] == null ? null : json['reviewer'] as String,
        createdAt: DateTime.parse(json['created_at'] as String),
        reviewedAt: json['reviewed_at'] == null ? null : DateTime.parse(json['reviewed_at'] as String),
        listingHiddenByReport: json['listing_hidden_by_report'] as bool,
        reviews: (json['reviews'] as List<dynamic>).map((e) => ListingReportReviewOut.fromJson(e as Map<String, dynamic>)).toList(),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'listing_id': listingId,
        'listing_title': listingTitle,
        'listing_owner_name': listingOwnerName,
        'reporter_id': reporterId,
        'reporter': reporter,
        'reason': reason,
        'details': details,
        'status': status,
        if (reviewer != null) 'reviewer': reviewer,
        'created_at': createdAt.toIso8601String(),
        if (reviewedAt != null) 'reviewed_at': reviewedAt?.toIso8601String(),
        'listing_hidden_by_report': listingHiddenByReport,
        'reviews': reviews.map((e) => e.toJson()).toList(),
      };
}

/// Generated from the `ListingReportReviewOut` OpenAPI schema.
class ListingReportReviewOut {
  const ListingReportReviewOut({
    required this.id,
    this.reviewerId,
    required this.reviewer,
    required this.action,
    required this.createdAt,
  });

  final int id;
  final int? reviewerId;
  final String reviewer;
  final String action;
  final DateTime createdAt;

  factory ListingReportReviewOut.fromJson(Map<String, dynamic> json) => ListingReportReviewOut(
        id: json['id'] as int,
        reviewerId: json['reviewer_id'] == null ? null : json['reviewer_id'] as int,
        reviewer: json['reviewer'] as String,
        action: json['action'] as String,
        createdAt: DateTime.parse(json['created_at'] as String),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        if (reviewerId != null) 'reviewer_id': reviewerId,
        'reviewer': reviewer,
        'action': action,
        'created_at': createdAt.toIso8601String(),
      };
}

/// Generated from the `ListingReportIn` OpenAPI schema.
class ListingReportIn {
  const ListingReportIn({
    required this.reason,
    this.details,
  });

  final String reason;
  final String? details;

  factory ListingReportIn.fromJson(Map<String, dynamic> json) => ListingReportIn(
        reason: json['reason'] as String,
        details: json['details'] == null ? null : json['details'] as String,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'reason': reason,
        if (details != null) 'details': details,
      };
}

/// Generated from the `MemberListingReportOut` OpenAPI schema.
class MemberListingReportOut {
  const MemberListingReportOut({
    required this.id,
    required this.targetType,
    this.messageType,
    this.messageId,
    this.listingId,
    required this.listingTitle,
    required this.reason,
    required this.details,
    required this.status,
    required this.createdAt,
    this.reviewedAt,
  });

  final int id;
  final String targetType;
  final String? messageType;
  final int? messageId;
  final int? listingId;
  final String listingTitle;
  final String reason;
  final String details;
  final String status;
  final DateTime createdAt;
  final DateTime? reviewedAt;

  factory MemberListingReportOut.fromJson(Map<String, dynamic> json) => MemberListingReportOut(
        id: json['id'] as int,
        targetType: json['target_type'] as String,
        messageType: json['message_type'] == null ? null : json['message_type'] as String,
        messageId: json['message_id'] == null ? null : json['message_id'] as int,
        listingId: json['listing_id'] == null ? null : json['listing_id'] as int,
        listingTitle: json['listing_title'] as String,
        reason: json['reason'] as String,
        details: json['details'] as String,
        status: json['status'] as String,
        createdAt: DateTime.parse(json['created_at'] as String),
        reviewedAt: json['reviewed_at'] == null ? null : DateTime.parse(json['reviewed_at'] as String),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'target_type': targetType,
        if (messageType != null) 'message_type': messageType,
        if (messageId != null) 'message_id': messageId,
        if (listingId != null) 'listing_id': listingId,
        'listing_title': listingTitle,
        'reason': reason,
        'details': details,
        'status': status,
        'created_at': createdAt.toIso8601String(),
        if (reviewedAt != null) 'reviewed_at': reviewedAt?.toIso8601String(),
      };
}

/// Generated from the `MemberListingReportPageOut` OpenAPI schema.
class MemberListingReportPageOut {
  const MemberListingReportPageOut({
    required this.items,
    required this.offset,
    required this.limit,
    this.nextOffset,
  });

  final List<MemberListingReportOut> items;
  final int offset;
  final int limit;
  final int? nextOffset;

  factory MemberListingReportPageOut.fromJson(Map<String, dynamic> json) => MemberListingReportPageOut(
        items: (json['items'] as List<dynamic>).map((e) => MemberListingReportOut.fromJson(e as Map<String, dynamic>)).toList(),
        offset: json['offset'] as int,
        limit: json['limit'] as int,
        nextOffset: json['next_offset'] == null ? null : json['next_offset'] as int,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'items': items.map((e) => e.toJson()).toList(),
        'offset': offset,
        'limit': limit,
        if (nextOffset != null) 'next_offset': nextOffset,
      };
}

/// Generated from the `ListingReportPageOut` OpenAPI schema.
class ListingReportPageOut {
  const ListingReportPageOut({
    required this.items,
    required this.offset,
    required this.limit,
    this.nextOffset,
  });

  final List<ListingReportOut> items;
  final int offset;
  final int limit;
  final int? nextOffset;

  factory ListingReportPageOut.fromJson(Map<String, dynamic> json) => ListingReportPageOut(
        items: (json['items'] as List<dynamic>).map((e) => ListingReportOut.fromJson(e as Map<String, dynamic>)).toList(),
        offset: json['offset'] as int,
        limit: json['limit'] as int,
        nextOffset: json['next_offset'] == null ? null : json['next_offset'] as int,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'items': items.map((e) => e.toJson()).toList(),
        'offset': offset,
        'limit': limit,
        if (nextOffset != null) 'next_offset': nextOffset,
      };
}

/// Generated from the `ListingReportReviewIn` OpenAPI schema.
class ListingReportReviewIn {
  const ListingReportReviewIn({
    required this.action,
  });

  final String action;

  factory ListingReportReviewIn.fromJson(Map<String, dynamic> json) => ListingReportReviewIn(
        action: json['action'] as String,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'action': action,
      };
}

/// Generated from the `BrandColorsOut` OpenAPI schema.
class BrandColorsOut {
  const BrandColorsOut({
    this.primary,
    this.secondary,
    this.neutral,
  });

  final String? primary;
  final String? secondary;
  final String? neutral;

  factory BrandColorsOut.fromJson(Map<String, dynamic> json) => BrandColorsOut(
        primary: json['primary'] == null ? null : json['primary'] as String,
        secondary: json['secondary'] == null ? null : json['secondary'] as String,
        neutral: json['neutral'] == null ? null : json['neutral'] as String,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        if (primary != null) 'primary': primary,
        if (secondary != null) 'secondary': secondary,
        if (neutral != null) 'neutral': neutral,
      };
}

/// Generated from the `PublicBrandingOut` OpenAPI schema.
class PublicBrandingOut {
  const PublicBrandingOut({
    this.logoUrl,
    this.faviconUrl,
    required this.colors,
    this.palette,
  });

  final String? logoUrl;
  final String? faviconUrl;
  final BrandColorsOut colors;
  final Map<String, dynamic>? palette;

  factory PublicBrandingOut.fromJson(Map<String, dynamic> json) => PublicBrandingOut(
        logoUrl: json['logo_url'] == null ? null : json['logo_url'] as String,
        faviconUrl: json['favicon_url'] == null ? null : json['favicon_url'] as String,
        colors: BrandColorsOut.fromJson(json['colors'] as Map<String, dynamic>),
        palette: json['palette'] == null ? null : Map<String, dynamic>.from(json['palette'] as Map),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        if (logoUrl != null) 'logo_url': logoUrl,
        if (faviconUrl != null) 'favicon_url': faviconUrl,
        'colors': colors.toJson(),
        if (palette != null) 'palette': palette,
      };
}

/// Generated from the `ServerCityOut` OpenAPI schema.
class ServerCityOut {
  const ServerCityOut({
    required this.slug,
    required this.name,
    required this.countryCode,
    required this.centerLng,
    required this.centerLat,
    required this.zoom,
    this.boundsKm,
  });

  final String slug;
  final String name;
  final String countryCode;
  final double centerLng;
  final double centerLat;
  final double zoom;
  final double? boundsKm;

  factory ServerCityOut.fromJson(Map<String, dynamic> json) => ServerCityOut(
        slug: json['slug'] as String,
        name: json['name'] as String,
        countryCode: json['country_code'] as String,
        centerLng: json['center_lng'] as double,
        centerLat: json['center_lat'] as double,
        zoom: json['zoom'] as double,
        boundsKm: json['bounds_km'] == null ? null : json['bounds_km'] as double,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'slug': slug,
        'name': name,
        'country_code': countryCode,
        'center_lng': centerLng,
        'center_lat': centerLat,
        'zoom': zoom,
        if (boundsKm != null) 'bounds_km': boundsKm,
      };
}

/// Generated from the `ServerInfoOut` OpenAPI schema.
class ServerInfoOut {
  const ServerInfoOut({
    required this.software,
    required this.apiVersion,
    required this.name,
    required this.description,
    required this.defaultLocale,
    required this.locales,
    required this.cities,
    required this.defaultCity,
    required this.tileUrl,
    required this.signup,
    this.branding,
  });

  final String software;
  final int apiVersion;
  final String name;
  final String description;
  final String defaultLocale;
  final List<String> locales;
  final List<ServerCityOut> cities;
  final String defaultCity;
  final String tileUrl;
  final String signup;
  final PublicBrandingOut? branding;

  factory ServerInfoOut.fromJson(Map<String, dynamic> json) => ServerInfoOut(
        software: json['software'] as String,
        apiVersion: json['api_version'] as int,
        name: json['name'] as String,
        description: json['description'] as String,
        defaultLocale: json['default_locale'] as String,
        locales: (json['locales'] as List<dynamic>).map((e) => e as String).toList(),
        cities: (json['cities'] as List<dynamic>).map((e) => ServerCityOut.fromJson(e as Map<String, dynamic>)).toList(),
        defaultCity: json['default_city'] as String,
        tileUrl: json['tile_url'] as String,
        signup: json['signup'] as String,
        branding: json['branding'] == null ? null : PublicBrandingOut.fromJson(json['branding'] as Map<String, dynamic>),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'software': software,
        'api_version': apiVersion,
        'name': name,
        'description': description,
        'default_locale': defaultLocale,
        'locales': locales.map((e) => e).toList(),
        'cities': cities.map((e) => e.toJson()).toList(),
        'default_city': defaultCity,
        'tile_url': tileUrl,
        'signup': signup,
        if (branding != null) 'branding': branding?.toJson(),
      };
}

/// Generated from the `BrandAssetOut` OpenAPI schema.
class BrandAssetOut {
  const BrandAssetOut({
    required this.url,
    required this.contentType,
  });

  final String url;
  final String contentType;

  factory BrandAssetOut.fromJson(Map<String, dynamic> json) => BrandAssetOut(
        url: json['url'] as String,
        contentType: json['content_type'] as String,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'url': url,
        'content_type': contentType,
      };
}

/// Generated from the `BrandingDefaultsOut` OpenAPI schema.
class BrandingDefaultsOut {
  const BrandingDefaultsOut({
    required this.name,
    required this.description,
  });

  final String name;
  final String description;

  factory BrandingDefaultsOut.fromJson(Map<String, dynamic> json) => BrandingDefaultsOut(
        name: json['name'] as String,
        description: json['description'] as String,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'name': name,
        'description': description,
      };
}

/// Generated from the `BrandingOut` OpenAPI schema.
class BrandingOut {
  const BrandingOut({
    required this.name,
    required this.description,
    required this.primaryColor,
    required this.secondaryColor,
    required this.neutralColor,
    this.palette,
    this.logo,
    this.favicon,
    required this.defaults,
    this.updatedAt,
  });

  final String name;
  final String description;
  final String primaryColor;
  final String secondaryColor;
  final String neutralColor;
  final Map<String, dynamic>? palette;
  final BrandAssetOut? logo;
  final BrandAssetOut? favicon;
  final BrandingDefaultsOut defaults;
  final DateTime? updatedAt;

  factory BrandingOut.fromJson(Map<String, dynamic> json) => BrandingOut(
        name: json['name'] as String,
        description: json['description'] as String,
        primaryColor: json['primary_color'] as String,
        secondaryColor: json['secondary_color'] as String,
        neutralColor: json['neutral_color'] as String,
        palette: json['palette'] == null ? null : Map<String, dynamic>.from(json['palette'] as Map),
        logo: json['logo'] == null ? null : BrandAssetOut.fromJson(json['logo'] as Map<String, dynamic>),
        favicon: json['favicon'] == null ? null : BrandAssetOut.fromJson(json['favicon'] as Map<String, dynamic>),
        defaults: BrandingDefaultsOut.fromJson(json['defaults'] as Map<String, dynamic>),
        updatedAt: json['updated_at'] == null ? null : DateTime.parse(json['updated_at'] as String),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'name': name,
        'description': description,
        'primary_color': primaryColor,
        'secondary_color': secondaryColor,
        'neutral_color': neutralColor,
        if (palette != null) 'palette': palette,
        if (logo != null) 'logo': logo?.toJson(),
        if (favicon != null) 'favicon': favicon?.toJson(),
        'defaults': defaults.toJson(),
        if (updatedAt != null) 'updated_at': updatedAt?.toIso8601String(),
      };
}

/// Generated from the `BrandingIn` OpenAPI schema.
class BrandingIn {
  const BrandingIn({
    this.name,
    this.description,
    this.primaryColor,
    this.secondaryColor,
    this.neutralColor,
    this.palette,
  });

  final String? name;
  final String? description;
  final String? primaryColor;
  final String? secondaryColor;
  final String? neutralColor;
  final Map<String, dynamic>? palette;

  factory BrandingIn.fromJson(Map<String, dynamic> json) => BrandingIn(
        name: json['name'] == null ? null : json['name'] as String,
        description: json['description'] == null ? null : json['description'] as String,
        primaryColor: json['primary_color'] == null ? null : json['primary_color'] as String,
        secondaryColor: json['secondary_color'] == null ? null : json['secondary_color'] as String,
        neutralColor: json['neutral_color'] == null ? null : json['neutral_color'] as String,
        palette: json['palette'] == null ? null : Map<String, dynamic>.from(json['palette'] as Map),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        if (name != null) 'name': name,
        if (description != null) 'description': description,
        if (primaryColor != null) 'primary_color': primaryColor,
        if (secondaryColor != null) 'secondary_color': secondaryColor,
        if (neutralColor != null) 'neutral_color': neutralColor,
        if (palette != null) 'palette': palette,
      };
}

/// Generated from the `LocalityOut` OpenAPI schema.
class LocalityOut {
  const LocalityOut({
    required this.cities,
    required this.defaultCity,
    required this.source,
    this.tiles,
    this.download,
    required this.limits,
    required this.remoteTileUrl,
    required this.tilesFile,
  });

  final List<ServerCityOut> cities;
  final String defaultCity;
  final String source;
  final TilesetOut? tiles;
  final TileDownloadOut? download;
  final TileLimitsOut limits;
  final String remoteTileUrl;
  final String tilesFile;

  factory LocalityOut.fromJson(Map<String, dynamic> json) => LocalityOut(
        cities: (json['cities'] as List<dynamic>).map((e) => ServerCityOut.fromJson(e as Map<String, dynamic>)).toList(),
        defaultCity: json['default_city'] as String,
        source: json['source'] as String,
        tiles: json['tiles'] == null ? null : TilesetOut.fromJson(json['tiles'] as Map<String, dynamic>),
        download: json['download'] == null ? null : TileDownloadOut.fromJson(json['download'] as Map<String, dynamic>),
        limits: TileLimitsOut.fromJson(json['limits'] as Map<String, dynamic>),
        remoteTileUrl: json['remote_tile_url'] as String,
        tilesFile: json['tiles_file'] as String,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'cities': cities.map((e) => e.toJson()).toList(),
        'default_city': defaultCity,
        'source': source,
        if (tiles != null) 'tiles': tiles?.toJson(),
        if (download != null) 'download': download?.toJson(),
        'limits': limits.toJson(),
        'remote_tile_url': remoteTileUrl,
        'tiles_file': tilesFile,
      };
}

/// Generated from the `TileDownloadOut` OpenAPI schema.
class TileDownloadOut {
  const TileDownloadOut({
    required this.id,
    required this.status,
    required this.tilesTotal,
    required this.tilesDone,
    required this.bytesDone,
    required this.error,
    required this.startedAt,
    this.finishedAt,
  });

  final int id;
  final String status;
  final int tilesTotal;
  final int tilesDone;
  final int bytesDone;
  final String error;
  final DateTime startedAt;
  final DateTime? finishedAt;

  factory TileDownloadOut.fromJson(Map<String, dynamic> json) => TileDownloadOut(
        id: json['id'] as int,
        status: json['status'] as String,
        tilesTotal: json['tiles_total'] as int,
        tilesDone: json['tiles_done'] as int,
        bytesDone: json['bytes_done'] as int,
        error: json['error'] as String,
        startedAt: DateTime.parse(json['started_at'] as String),
        finishedAt: json['finished_at'] == null ? null : DateTime.parse(json['finished_at'] as String),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'status': status,
        'tiles_total': tilesTotal,
        'tiles_done': tilesDone,
        'bytes_done': bytesDone,
        'error': error,
        'started_at': startedAt.toIso8601String(),
        if (finishedAt != null) 'finished_at': finishedAt?.toIso8601String(),
      };
}

/// Generated from the `TileLimitsOut` OpenAPI schema.
class TileLimitsOut {
  const TileLimitsOut({
    required this.maxTiles,
    required this.maxBytes,
    required this.maxZoom,
    required this.maxUploadBytes,
  });

  final int maxTiles;
  final int maxBytes;
  final int maxZoom;
  final int maxUploadBytes;

  factory TileLimitsOut.fromJson(Map<String, dynamic> json) => TileLimitsOut(
        maxTiles: json['max_tiles'] as int,
        maxBytes: json['max_bytes'] as int,
        maxZoom: json['max_zoom'] as int,
        maxUploadBytes: json['max_upload_bytes'] as int,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'max_tiles': maxTiles,
        'max_bytes': maxBytes,
        'max_zoom': maxZoom,
        'max_upload_bytes': maxUploadBytes,
      };
}

/// Generated from the `TilesetOut` OpenAPI schema.
class TilesetOut {
  const TilesetOut({
    required this.origin,
    required this.tilejsonUrl,
    required this.sizeBytes,
    required this.tileCount,
    required this.minzoom,
    required this.maxzoom,
    this.bounds,
    required this.attribution,
    required this.updatedAt,
  });

  final String origin;
  final String tilejsonUrl;
  final int sizeBytes;
  final int tileCount;
  final int minzoom;
  final int maxzoom;
  final List<double>? bounds;
  final String attribution;
  final DateTime updatedAt;

  factory TilesetOut.fromJson(Map<String, dynamic> json) => TilesetOut(
        origin: json['origin'] as String,
        tilejsonUrl: json['tilejson_url'] as String,
        sizeBytes: json['size_bytes'] as int,
        tileCount: json['tile_count'] as int,
        minzoom: json['minzoom'] as int,
        maxzoom: json['maxzoom'] as int,
        bounds: json['bounds'] == null ? null : (json['bounds'] as List<dynamic>).map((e) => e as double).toList(),
        attribution: json['attribution'] as String,
        updatedAt: DateTime.parse(json['updated_at'] as String),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'origin': origin,
        'tilejson_url': tilejsonUrl,
        'size_bytes': sizeBytes,
        'tile_count': tileCount,
        'minzoom': minzoom,
        'maxzoom': maxzoom,
        if (bounds != null) 'bounds': bounds?.map((e) => e).toList(),
        'attribution': attribution,
        'updated_at': updatedAt.toIso8601String(),
      };
}

/// Generated from the `CityIn` OpenAPI schema.
class CityIn {
  const CityIn({
    required this.slug,
    required this.name,
    this.countryCode,
    required this.centerLng,
    required this.centerLat,
    required this.zoom,
    required this.boundsKm,
  });

  final String slug;
  final String name;
  final String? countryCode;
  final double centerLng;
  final double centerLat;
  final double zoom;
  final double boundsKm;

  factory CityIn.fromJson(Map<String, dynamic> json) => CityIn(
        slug: json['slug'] as String,
        name: json['name'] as String,
        countryCode: json['country_code'] == null ? null : json['country_code'] as String,
        centerLng: json['center_lng'] as double,
        centerLat: json['center_lat'] as double,
        zoom: json['zoom'] as double,
        boundsKm: json['bounds_km'] as double,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'slug': slug,
        'name': name,
        if (countryCode != null) 'country_code': countryCode,
        'center_lng': centerLng,
        'center_lat': centerLat,
        'zoom': zoom,
        'bounds_km': boundsKm,
      };
}

/// Generated from the `LocalityIn` OpenAPI schema.
class LocalityIn {
  const LocalityIn({
    required this.cities,
    this.defaultCity,
  });

  final List<CityIn> cities;
  final String? defaultCity;

  factory LocalityIn.fromJson(Map<String, dynamic> json) => LocalityIn(
        cities: (json['cities'] as List<dynamic>).map((e) => CityIn.fromJson(e as Map<String, dynamic>)).toList(),
        defaultCity: json['default_city'] == null ? null : json['default_city'] as String,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'cities': cities.map((e) => e.toJson()).toList(),
        if (defaultCity != null) 'default_city': defaultCity,
      };
}

/// Generated from the `GeocodeOut` OpenAPI schema.
class GeocodeOut {
  const GeocodeOut({
    required this.results,
  });

  final List<GeocodeResultOut> results;

  factory GeocodeOut.fromJson(Map<String, dynamic> json) => GeocodeOut(
        results: (json['results'] as List<dynamic>).map((e) => GeocodeResultOut.fromJson(e as Map<String, dynamic>)).toList(),
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'results': results.map((e) => e.toJson()).toList(),
      };
}

/// Generated from the `GeocodeResultOut` OpenAPI schema.
class GeocodeResultOut {
  const GeocodeResultOut({
    required this.name,
    required this.label,
    required this.countryCode,
    required this.centerLng,
    required this.centerLat,
    required this.boundsKm,
  });

  final String name;
  final String label;
  final String countryCode;
  final double centerLng;
  final double centerLat;
  final double boundsKm;

  factory GeocodeResultOut.fromJson(Map<String, dynamic> json) => GeocodeResultOut(
        name: json['name'] as String,
        label: json['label'] as String,
        countryCode: json['country_code'] as String,
        centerLng: json['center_lng'] as double,
        centerLat: json['center_lat'] as double,
        boundsKm: json['bounds_km'] as double,
      );

  Map<String, dynamic> toJson() => <String, dynamic>{
        'name': name,
        'label': label,
        'country_code': countryCode,
        'center_lng': centerLng,
        'center_lat': centerLat,
        'bounds_km': boundsKm,
      };
}
