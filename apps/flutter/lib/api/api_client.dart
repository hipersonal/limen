// GENERATED — do not edit.
// Typed dio client for the Limen API.
// Source: apps/api OpenAPI schema (apps/flutter/openapi.json).
// Regenerate: npm run gen:api --workspace @workspace/flutter

import 'package:dio/dio.dart';

import 'models.dart';

/// Thin typed wrapper over [Dio]. Interceptors (auth, logging, retries) belong
/// on the injected [Dio] instance — see lib/api/dio_provider.dart — so this
/// file stays purely generated.
class LimenApiClient {
  const LimenApiClient(this._dio);

  final Dio _dio;

  /// Get Csrf
  /// `GET /api/auth/csrf`
  Future<void> getCsrf() async {
    await _dio.get<void>('/api/auth/csrf');
  }

  /// Auth Login
  /// `POST /api/auth/login`
  Future<LoginOut> authLogin({
    required LoginIn body,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/auth/login', data: body.toJson());
    return LoginOut.fromJson(response.data!);
  }

  /// Totp Verify
  /// `POST /api/auth/totp/verify`
  Future<SessionOut> totpVerify({
    required TotpVerifyIn body,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/auth/totp/verify', data: body.toJson());
    return SessionOut.fromJson(response.data!);
  }

  /// Totp Setup Begin
  /// `POST /api/auth/totp/setup/begin`
  Future<TotpSetupOut> totpSetupBegin() async {
    final response = await _dio.post<Map<String, dynamic>>('/api/auth/totp/setup/begin');
    return TotpSetupOut.fromJson(response.data!);
  }

  /// Totp Setup Confirm
  /// `POST /api/auth/totp/setup/confirm`
  Future<SessionOut> totpSetupConfirm({
    required TotpVerifyIn body,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/auth/totp/setup/confirm', data: body.toJson());
    return SessionOut.fromJson(response.data!);
  }

  /// Auth Logout
  /// `POST /api/auth/logout`
  Future<void> authLogout() async {
    await _dio.post<void>('/api/auth/logout');
  }

  /// Auth Me
  /// `GET /api/auth/me`
  Future<SessionOut> authMe() async {
    final response = await _dio.get<Map<String, dynamic>>('/api/auth/me');
    return SessionOut.fromJson(response.data!);
  }

  /// List Users
  /// `GET /api/users`
  Future<UserListOut> listUsers() async {
    final response = await _dio.get<Map<String, dynamic>>('/api/users');
    return UserListOut.fromJson(response.data!);
  }

  /// Create Invite
  /// `POST /api/invites`
  Future<InviteCreateOut> createInvite({
    required InviteCreateIn body,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/invites', data: body.toJson());
    return InviteCreateOut.fromJson(response.data!);
  }

  /// List Invites
  /// `GET /api/invites`
  Future<InviteListOut> listInvites() async {
    final response = await _dio.get<Map<String, dynamic>>('/api/invites');
    return InviteListOut.fromJson(response.data!);
  }

  /// Register Validate
  /// `GET /api/register/validate`
  Future<RegisterValidateOut> registerValidate({
    String? token,
  }) async {
    final query = <String, dynamic>{
      'token': ?token,
    };
    final response = await _dio.get<Map<String, dynamic>>('/api/register/validate', queryParameters: query);
    return RegisterValidateOut.fromJson(response.data!);
  }

  /// Register
  /// `POST /api/register`
  Future<LoginOut> register({
    required RegisterIn body,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/register', data: body.toJson());
    return LoginOut.fromJson(response.data!);
  }

  /// Get Published Layout
  /// `GET /api/layouts/{page_type}`
  Future<PublishedLayoutOut> getPublishedLayout({
    required String pageType,
  }) async {
    final response = await _dio.get<Map<String, dynamic>>('/api/layouts/$pageType');
    return PublishedLayoutOut.fromJson(response.data!);
  }

  /// Get Draft
  /// `GET /api/layouts/{page_type}/draft`
  Future<LayoutDraftOut> getDraft({
    required String pageType,
  }) async {
    final response = await _dio.get<Map<String, dynamic>>('/api/layouts/$pageType/draft');
    return LayoutDraftOut.fromJson(response.data!);
  }

  /// Save Draft
  /// `PUT /api/layouts/{page_type}/draft`
  Future<LayoutDraftOut> saveDraft({
    required String pageType,
    required LayoutDraftIn body,
  }) async {
    final response = await _dio.put<Map<String, dynamic>>('/api/layouts/$pageType/draft', data: body.toJson());
    return LayoutDraftOut.fromJson(response.data!);
  }

  /// Publish
  /// `POST /api/layouts/{page_type}/publish`
  Future<LayoutDraftOut> publish({
    required String pageType,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/layouts/$pageType/publish');
    return LayoutDraftOut.fromJson(response.data!);
  }

  /// Discard Draft
  /// `POST /api/layouts/{page_type}/discard`
  Future<LayoutDraftOut> discardDraft({
    required String pageType,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/layouts/$pageType/discard');
    return LayoutDraftOut.fromJson(response.data!);
  }

  /// List Listings
  /// `GET /api/listings`
  Future<List<ListingOut>> listListings({
    String? city,
    String? category,
    int? limit,
    int? offset,
  }) async {
    final query = <String, dynamic>{
      'city': ?city,
      'category': ?category,
      'limit': ?limit,
      'offset': ?offset,
    };
    final response = await _dio.get<List<dynamic>>('/api/listings', queryParameters: query);
    return response.data!.map((e) => ListingOut.fromJson(e as Map<String, dynamic>)).toList();
  }

  /// Get Listing
  /// `GET /api/listings/{listing_id}`
  Future<ListingOut> getListing({
    required int listingId,
  }) async {
    final response = await _dio.get<Map<String, dynamic>>('/api/listings/$listingId');
    return ListingOut.fromJson(response.data!);
  }

  /// Delete Listing
  /// `DELETE /api/listings/{listing_id}`
  Future<void> deleteListing({
    required int listingId,
  }) async {
    await _dio.delete<void>('/api/listings/$listingId');
  }

  /// Get Listing Image
  /// `GET /api/listings/{listing_id}/images/{image_id}`
  Future<void> getListingImage({
    required int listingId,
    required int imageId,
  }) async {
    await _dio.get<void>('/api/listings/$listingId/images/$imageId');
  }

  /// Get Server Info
  /// `GET /api/server`
  Future<ServerInfoOut> getServerInfo() async {
    final response = await _dio.get<Map<String, dynamic>>('/api/server');
    return ServerInfoOut.fromJson(response.data!);
  }

  /// Get Branding
  /// `GET /api/server/branding`
  Future<BrandingOut> getBranding() async {
    final response = await _dio.get<Map<String, dynamic>>('/api/server/branding');
    return BrandingOut.fromJson(response.data!);
  }

  /// Update Branding
  /// `PUT /api/server/branding`
  Future<BrandingOut> updateBranding({
    required BrandingIn body,
  }) async {
    final response = await _dio.put<Map<String, dynamic>>('/api/server/branding', data: body.toJson());
    return BrandingOut.fromJson(response.data!);
  }

  /// Get Brand Asset
  /// `GET /api/server/branding/{kind}`
  Future<void> getBrandAsset({
    required String kind,
  }) async {
    await _dio.get<void>('/api/server/branding/$kind');
  }

  /// Delete Brand Asset
  /// `DELETE /api/server/branding/{kind}`
  Future<BrandingOut> deleteBrandAsset({
    required String kind,
  }) async {
    final response = await _dio.delete<Map<String, dynamic>>('/api/server/branding/$kind');
    return BrandingOut.fromJson(response.data!);
  }

  /// Get Locality
  /// `GET /api/locality`
  Future<LocalityOut> serverLocalityApiGetLocality() async {
    final response = await _dio.get<Map<String, dynamic>>('/api/locality');
    return LocalityOut.fromJson(response.data!);
  }

  /// Save Locality
  /// `PUT /api/locality`
  Future<LocalityOut> serverLocalityApiSaveLocality({
    required LocalityIn body,
  }) async {
    final response = await _dio.put<Map<String, dynamic>>('/api/locality', data: body.toJson());
    return LocalityOut.fromJson(response.data!);
  }

  /// Search Cities
  /// `GET /api/locality/search`
  Future<GeocodeOut> serverLocalityApiSearchCities({
    String? q,
    String? lang,
  }) async {
    final query = <String, dynamic>{
      'q': ?q,
      'lang': ?lang,
    };
    final response = await _dio.get<Map<String, dynamic>>('/api/locality/search', queryParameters: query);
    return GeocodeOut.fromJson(response.data!);
  }

  /// Start Tile Download
  /// `POST /api/locality/tiles/download`
  Future<void> serverLocalityApiStartTileDownload() async {
    await _dio.post<void>('/api/locality/tiles/download');
  }

  /// Get Tile Download
  /// `GET /api/locality/tiles/download`
  Future<TileDownloadOut> serverLocalityApiGetTileDownload() async {
    final response = await _dio.get<Map<String, dynamic>>('/api/locality/tiles/download');
    return TileDownloadOut.fromJson(response.data!);
  }

  /// Delete Tiles
  /// `DELETE /api/locality/tiles`
  Future<LocalityOut> serverLocalityApiDeleteTiles() async {
    final response = await _dio.delete<Map<String, dynamic>>('/api/locality/tiles');
    return LocalityOut.fromJson(response.data!);
  }

  /// Get Tilejson
  /// `GET /api/tiles`
  Future<void> serverLocalityApiGetTilejson() async {
    await _dio.get<void>('/api/tiles');
  }

  /// Get Tile
  /// `GET /api/tiles/{z}/{x}/{y}`
  Future<void> serverLocalityApiGetTile({
    required int z,
    required int x,
    required int y,
  }) async {
    await _dio.get<void>('/api/tiles/$z/$x/$y');
  }
}
