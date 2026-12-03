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

  /// Auth Mobile Token
  /// `POST /api/auth/token`
  Future<MobileTokenOut> authMobileToken({
    required LoginIn body,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/auth/token', data: body.toJson());
    return MobileTokenOut.fromJson(response.data!);
  }

  /// Auth Mobile Token Logout
  /// `POST /api/auth/token/logout`
  Future<void> authMobileTokenLogout() async {
    await _dio.post<void>('/api/auth/token/logout');
  }

  /// List Mobile Tokens
  /// `GET /api/auth/me/tokens`
  Future<MobileTokenListOut> listMobileTokens() async {
    final response = await _dio.get<Map<String, dynamic>>('/api/auth/me/tokens');
    return MobileTokenListOut.fromJson(response.data!);
  }

  /// Revoke Mobile Token
  /// `DELETE /api/auth/me/tokens/{token_id}`
  Future<void> revokeMobileToken({
    required int tokenId,
  }) async {
    await _dio.delete<void>('/api/auth/me/tokens/$tokenId');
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

  /// Get Map Origin
  /// `GET /api/auth/me/map-origin/{city}`
  Future<MapOriginOut> getMapOrigin({
    required String city,
  }) async {
    final response = await _dio.get<Map<String, dynamic>>('/api/auth/me/map-origin/$city');
    return MapOriginOut.fromJson(response.data!);
  }

  /// Save Map Origin
  /// `PUT /api/auth/me/map-origin/{city}`
  Future<void> saveMapOrigin({
    required String city,
    required MapOriginPoint body,
  }) async {
    await _dio.put<void>('/api/auth/me/map-origin/$city', data: body.toJson());
  }

  /// List Member Invites
  /// `GET /api/auth/me/invites`
  Future<MemberInviteListOut> listMemberInvites() async {
    final response = await _dio.get<Map<String, dynamic>>('/api/auth/me/invites');
    return MemberInviteListOut.fromJson(response.data!);
  }

  /// Create Member Invite
  /// `POST /api/auth/me/invites`
  Future<InviteCreateOut> createMemberInvite({
    required InviteCreateIn body,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/auth/me/invites', data: body.toJson());
    return InviteCreateOut.fromJson(response.data!);
  }

  /// Revoke Member Invite
  /// `DELETE /api/auth/me/invites/{invite_id}`
  Future<void> revokeMemberInvite({
    required String inviteId,
  }) async {
    await _dio.delete<void>('/api/auth/me/invites/$inviteId');
  }

  /// Dashboard
  /// `GET /api/dashboard`
  Future<DashboardOut> dashboard() async {
    final response = await _dio.get<Map<String, dynamic>>('/api/dashboard');
    return DashboardOut.fromJson(response.data!);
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

  /// Get Owned Listing
  /// `GET /api/listings/{listing_id}/edit`
  Future<ListingOut> getOwnedListing({
    required int listingId,
  }) async {
    final response = await _dio.get<Map<String, dynamic>>('/api/listings/$listingId/edit');
    return ListingOut.fromJson(response.data!);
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

  /// Update Listing Location
  /// `PATCH /api/listings/{listing_id}/location`
  Future<ListingOut> updateListingLocation({
    required int listingId,
    required ListingLocationIn body,
  }) async {
    final response = await _dio.patch<Map<String, dynamic>>('/api/listings/$listingId/location', data: body.toJson());
    return ListingOut.fromJson(response.data!);
  }

  /// Get Listing Image
  /// `GET /api/listings/{listing_id}/images/{image_id}`
  Future<void> getListingImage({
    required int listingId,
    required int imageId,
  }) async {
    await _dio.get<void>('/api/listings/$listingId/images/$imageId');
  }

  /// Get Owned Listing Image
  /// `GET /api/listings/{listing_id}/owned-images/{image_id}`
  Future<void> getOwnedListingImage({
    required int listingId,
    required int imageId,
  }) async {
    await _dio.get<void>('/api/listings/$listingId/owned-images/$imageId');
  }

  /// Set Listing Paused
  /// `PATCH /api/listings/{listing_id}/availability`
  Future<ListingOut> setListingPaused({
    required int listingId,
    required ListingAvailabilityIn body,
  }) async {
    final response = await _dio.patch<Map<String, dynamic>>('/api/listings/$listingId/availability', data: body.toJson());
    return ListingOut.fromJson(response.data!);
  }

  /// Search Listings
  /// `GET /api/market/listings`
  Future<ListingPageOut> searchListings({
    String? city,
    String? category,
    String? kind,
    String? query,
    String? mode,
    double? lat,
    double? lng,
    double? radiusKm,
    String? sort,
    int? limit,
    int? offset,
  }) async {
    final query = <String, dynamic>{
      'city': ?city,
      'category': ?category,
      'kind': ?kind,
      'query': ?query,
      'mode': ?mode,
      'lat': ?lat,
      'lng': ?lng,
      'radius_km': ?radiusKm,
      'sort': ?sort,
      'limit': ?limit,
      'offset': ?offset,
    };
    final response = await _dio.get<Map<String, dynamic>>('/api/market/listings', queryParameters: query);
    return ListingPageOut.fromJson(response.data!);
  }

  /// Listing Density
  /// `GET /api/market/listing-density`
  Future<ListingDensityOut> listingDensity({
    String? city,
    String? category,
    String? query,
  }) async {
    final query = <String, dynamic>{
      'city': ?city,
      'category': ?category,
      'query': ?query,
    };
    final response = await _dio.get<Map<String, dynamic>>('/api/market/listing-density', queryParameters: query);
    return ListingDensityOut.fromJson(response.data!);
  }

  /// Listing Categories
  /// `GET /api/market/categories`
  Future<List<ListingCategoryOut>> listingCategories() async {
    final response = await _dio.get<List<dynamic>>('/api/market/categories');
    return response.data!.map((e) => ListingCategoryOut.fromJson(e as Map<String, dynamic>)).toList();
  }

  /// Admin Listing Categories
  /// `GET /api/market/categories/admin`
  Future<List<ListingCategoryOut>> adminListingCategories() async {
    final response = await _dio.get<List<dynamic>>('/api/market/categories/admin');
    return response.data!.map((e) => ListingCategoryOut.fromJson(e as Map<String, dynamic>)).toList();
  }

  /// Update Listing Categories
  /// `PUT /api/market/categories/admin`
  Future<List<ListingCategoryOut>> updateListingCategories({
    required ListingCategoryCatalogIn body,
  }) async {
    final response = await _dio.put<List<dynamic>>('/api/market/categories/admin', data: body.toJson());
    return response.data!.map((e) => ListingCategoryOut.fromJson(e as Map<String, dynamic>)).toList();
  }

  /// Seller Profile
  /// `GET /api/market/sellers/{seller}`
  Future<SellerOut> sellerProfile({
    required String seller,
    bool? includeListings,
  }) async {
    final query = <String, dynamic>{
      'include_listings': ?includeListings,
    };
    final response = await _dio.get<Map<String, dynamic>>('/api/market/sellers/$seller', queryParameters: query);
    return SellerOut.fromJson(response.data!);
  }

  /// Seller Listings
  /// `GET /api/market/sellers/{seller}/listings`
  Future<ListingPageOut> sellerListings({
    required String seller,
    int? offset,
    int? limit,
  }) async {
    final query = <String, dynamic>{
      'offset': ?offset,
      'limit': ?limit,
    };
    final response = await _dio.get<Map<String, dynamic>>('/api/market/sellers/$seller/listings', queryParameters: query);
    return ListingPageOut.fromJson(response.data!);
  }

  /// My Listings
  /// `GET /api/market/my-listings`
  Future<List<ListingOut>> myListings({
    int? offset,
  }) async {
    final query = <String, dynamic>{
      'offset': ?offset,
    };
    final response = await _dio.get<List<dynamic>>('/api/market/my-listings', queryParameters: query);
    return response.data!.map((e) => ListingOut.fromJson(e as Map<String, dynamic>)).toList();
  }

  /// Favorite Page
  /// `GET /api/market/favorites/page`
  Future<ListingPageOut> favoritePage({
    String? query,
    String? sort,
    int? limit,
    int? offset,
  }) async {
    final query = <String, dynamic>{
      'query': ?query,
      'sort': ?sort,
      'limit': ?limit,
      'offset': ?offset,
    };
    final response = await _dio.get<Map<String, dynamic>>('/api/market/favorites/page', queryParameters: query);
    return ListingPageOut.fromJson(response.data!);
  }

  /// Favorites
  /// `GET /api/market/favorites`
  Future<List<ListingOut>> favorites() async {
    final response = await _dio.get<List<dynamic>>('/api/market/favorites');
    return response.data!.map((e) => ListingOut.fromJson(e as Map<String, dynamic>)).toList();
  }

  /// Favorite State
  /// `GET /api/market/favorites/{listing_id}`
  Future<FavoriteStateOut> favoriteState({
    required int listingId,
  }) async {
    final response = await _dio.get<Map<String, dynamic>>('/api/market/favorites/$listingId');
    return FavoriteStateOut.fromJson(response.data!);
  }

  /// Save Favorite
  /// `PUT /api/market/favorites/{listing_id}`
  Future<FavoriteStateOut> saveFavorite({
    required int listingId,
  }) async {
    final response = await _dio.put<Map<String, dynamic>>('/api/market/favorites/$listingId');
    return FavoriteStateOut.fromJson(response.data!);
  }

  /// Delete Favorite
  /// `DELETE /api/market/favorites/{listing_id}`
  Future<FavoriteStateOut> deleteFavorite({
    required int listingId,
  }) async {
    final response = await _dio.delete<Map<String, dynamic>>('/api/market/favorites/$listingId');
    return FavoriteStateOut.fromJson(response.data!);
  }

  /// Member Blocks
  /// `GET /api/market/blocks`
  Future<MemberBlockPageOut> memberBlocks({
    int? offset,
    int? limit,
  }) async {
    final query = <String, dynamic>{
      'offset': ?offset,
      'limit': ?limit,
    };
    final response = await _dio.get<Map<String, dynamic>>('/api/market/blocks', queryParameters: query);
    return MemberBlockPageOut.fromJson(response.data!);
  }

  /// Member Block State
  /// `GET /api/market/blocks/{member_id}`
  Future<MemberBlockStateOut> memberBlockState({
    required int memberId,
  }) async {
    final response = await _dio.get<Map<String, dynamic>>('/api/market/blocks/$memberId');
    return MemberBlockStateOut.fromJson(response.data!);
  }

  /// Block Member
  /// `PUT /api/market/blocks/{member_id}`
  Future<MemberBlockStateOut> blockMember({
    required int memberId,
  }) async {
    final response = await _dio.put<Map<String, dynamic>>('/api/market/blocks/$memberId');
    return MemberBlockStateOut.fromJson(response.data!);
  }

  /// Unblock Member
  /// `DELETE /api/market/blocks/{member_id}`
  Future<MemberBlockStateOut> unblockMember({
    required int memberId,
  }) async {
    final response = await _dio.delete<Map<String, dynamic>>('/api/market/blocks/$memberId');
    return MemberBlockStateOut.fromJson(response.data!);
  }

  /// My Needs
  /// `GET /api/market/needs`
  Future<List<MarketNeedOut>> myNeeds() async {
    final response = await _dio.get<List<dynamic>>('/api/market/needs');
    return response.data!.map((e) => MarketNeedOut.fromJson(e as Map<String, dynamic>)).toList();
  }

  /// Create Need
  /// `POST /api/market/needs`
  Future<MarketNeedOut> createNeed({
    required MarketNeedIn body,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/market/needs', data: body.toJson());
    return MarketNeedOut.fromJson(response.data!);
  }

  /// My Needs Page
  /// `GET /api/market/needs/page`
  Future<MarketNeedPageOut> myNeedsPage({
    int? offset,
    int? limit,
  }) async {
    final query = <String, dynamic>{
      'offset': ?offset,
      'limit': ?limit,
    };
    final response = await _dio.get<Map<String, dynamic>>('/api/market/needs/page', queryParameters: query);
    return MarketNeedPageOut.fromJson(response.data!);
  }

  /// Admin Message Reports
  /// `GET /api/market/message-reports/admin`
  Future<MessageReportPageOut> adminMessageReports({
    String? status,
    int? offset,
    int? limit,
  }) async {
    final query = <String, dynamic>{
      'status': ?status,
      'offset': ?offset,
      'limit': ?limit,
    };
    final response = await _dio.get<Map<String, dynamic>>('/api/market/message-reports/admin', queryParameters: query);
    return MessageReportPageOut.fromJson(response.data!);
  }

  /// Review Message Report
  /// `POST /api/market/message-reports/{report_id}/admin`
  Future<MessageReportOut> reviewMessageReport({
    required int reportId,
    required MessageReportReviewIn body,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/market/message-reports/$reportId/admin', data: body.toJson());
    return MessageReportOut.fromJson(response.data!);
  }

  /// Close Need
  /// `POST /api/market/needs/{need_id}/close`
  Future<MarketNeedOut> closeNeed({
    required int needId,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/market/needs/$needId/close');
    return MarketNeedOut.fromJson(response.data!);
  }

  /// My Capacities
  /// `GET /api/market/capacities`
  Future<List<MemberCapacityOut>> myCapacities() async {
    final response = await _dio.get<List<dynamic>>('/api/market/capacities');
    return response.data!.map((e) => MemberCapacityOut.fromJson(e as Map<String, dynamic>)).toList();
  }

  /// Create Capacity
  /// `POST /api/market/capacities`
  Future<MemberCapacityOut> createCapacity({
    required MemberCapacityIn body,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/market/capacities', data: body.toJson());
    return MemberCapacityOut.fromJson(response.data!);
  }

  /// My Capacities Page
  /// `GET /api/market/capacities/page`
  Future<MemberCapacityPageOut> myCapacitiesPage({
    int? offset,
    int? limit,
  }) async {
    final query = <String, dynamic>{
      'offset': ?offset,
      'limit': ?limit,
    };
    final response = await _dio.get<Map<String, dynamic>>('/api/market/capacities/page', queryParameters: query);
    return MemberCapacityPageOut.fromJson(response.data!);
  }

  /// Set Capacity Active
  /// `PATCH /api/market/capacities/{capacity_id}/active`
  Future<MemberCapacityOut> setCapacityActive({
    required int capacityId,
    required MemberCapacityStatusIn body,
  }) async {
    final response = await _dio.patch<Map<String, dynamic>>('/api/market/capacities/$capacityId/active', data: body.toJson());
    return MemberCapacityOut.fromJson(response.data!);
  }

  /// My Interests
  /// `GET /api/market/interests`
  Future<List<MarketInterestOut>> myInterests() async {
    final response = await _dio.get<List<dynamic>>('/api/market/interests');
    return response.data!.map((e) => MarketInterestOut.fromJson(e as Map<String, dynamic>)).toList();
  }

  /// Create Interest
  /// `POST /api/market/interests`
  Future<MarketInterestOut> createInterest({
    required MarketInterestIn body,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/market/interests', data: body.toJson());
    return MarketInterestOut.fromJson(response.data!);
  }

  /// My Interests Page
  /// `GET /api/market/interests/page`
  Future<MarketInterestPageOut> myInterestsPage({
    int? offset,
    int? limit,
  }) async {
    final query = <String, dynamic>{
      'offset': ?offset,
      'limit': ?limit,
    };
    final response = await _dio.get<Map<String, dynamic>>('/api/market/interests/page', queryParameters: query);
    return MarketInterestPageOut.fromJson(response.data!);
  }

  /// Set Interest Active
  /// `PATCH /api/market/interests/{interest_id}/active`
  Future<MarketInterestOut> setInterestActive({
    required int interestId,
    required MarketInterestStatusIn body,
  }) async {
    final response = await _dio.patch<Map<String, dynamic>>('/api/market/interests/$interestId/active', data: body.toJson());
    return MarketInterestOut.fromJson(response.data!);
  }

  /// Delete Interest
  /// `DELETE /api/market/interests/{interest_id}`
  Future<void> deleteInterest({
    required int interestId,
  }) async {
    await _dio.delete<void>('/api/market/interests/$interestId');
  }

  /// Get Opportunity Preferences
  /// `GET /api/market/opportunity-preferences`
  Future<OpportunityPreferenceOut> getOpportunityPreferences() async {
    final response = await _dio.get<Map<String, dynamic>>('/api/market/opportunity-preferences');
    return OpportunityPreferenceOut.fromJson(response.data!);
  }

  /// Set Opportunity Preferences
  /// `PUT /api/market/opportunity-preferences`
  Future<OpportunityPreferenceOut> setOpportunityPreferences({
    required OpportunityPreferenceIn body,
  }) async {
    final response = await _dio.put<Map<String, dynamic>>('/api/market/opportunity-preferences', data: body.toJson());
    return OpportunityPreferenceOut.fromJson(response.data!);
  }

  /// My Opportunities
  /// `GET /api/market/opportunities`
  Future<List<OpportunityNoticeOut>> myOpportunities({
    int? offset,
    int? limit,
  }) async {
    final query = <String, dynamic>{
      'offset': ?offset,
      'limit': ?limit,
    };
    final response = await _dio.get<List<dynamic>>('/api/market/opportunities', queryParameters: query);
    return response.data!.map((e) => OpportunityNoticeOut.fromJson(e as Map<String, dynamic>)).toList();
  }

  /// My Offer Notices
  /// `GET /api/market/offers`
  Future<List<OfferNoticeOut>> myOfferNotices({
    int? offset,
    int? limit,
  }) async {
    final query = <String, dynamic>{
      'offset': ?offset,
      'limit': ?limit,
    };
    final response = await _dio.get<List<dynamic>>('/api/market/offers', queryParameters: query);
    return response.data!.map((e) => OfferNoticeOut.fromJson(e as Map<String, dynamic>)).toList();
  }

  /// Mark Opportunity Read
  /// `PUT /api/market/opportunities/{notice_id}/read`
  Future<OpportunityReadOut> markOpportunityRead({
    required int noticeId,
  }) async {
    final response = await _dio.put<Map<String, dynamic>>('/api/market/opportunities/$noticeId/read');
    return OpportunityReadOut.fromJson(response.data!);
  }

  /// Opportunity Messages
  /// `GET /api/market/needs/{need_id}/messages`
  Future<List<OpportunityMessageOut>> opportunityMessages({
    required int needId,
  }) async {
    final response = await _dio.get<List<dynamic>>('/api/market/needs/$needId/messages');
    return response.data!.map((e) => OpportunityMessageOut.fromJson(e as Map<String, dynamic>)).toList();
  }

  /// Send Opportunity Message
  /// `POST /api/market/needs/{need_id}/messages`
  Future<OpportunityMessageOut> sendOpportunityMessage({
    required int needId,
    required MessageIn body,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/market/needs/$needId/messages', data: body.toJson());
    return OpportunityMessageOut.fromJson(response.data!);
  }

  /// Mark Opportunity Message Read
  /// `PUT /api/market/needs/{need_id}/messages/{message_id}/read`
  Future<OpportunityReadOut> markOpportunityMessageRead({
    required int needId,
    required int messageId,
  }) async {
    final response = await _dio.put<Map<String, dynamic>>('/api/market/needs/$needId/messages/$messageId/read');
    return OpportunityReadOut.fromJson(response.data!);
  }

  /// Mark Opportunity Messages Read
  /// `PUT /api/market/needs/{need_id}/messages/read`
  Future<OpportunityReadOut> markOpportunityMessagesRead({
    required int needId,
    required OpportunityMessageReadIn body,
  }) async {
    final response = await _dio.put<Map<String, dynamic>>('/api/market/needs/$needId/messages/read', data: body.toJson());
    return OpportunityReadOut.fromJson(response.data!);
  }

  /// Unread Message Count
  /// `GET /api/market/unread-count`
  Future<UnreadMessageCountOut> unreadMessageCount() async {
    final response = await _dio.get<Map<String, dynamic>>('/api/market/unread-count');
    return UnreadMessageCountOut.fromJson(response.data!);
  }

  /// Messages
  /// `GET /api/market/messages`
  Future<List<MessageOut>> messages() async {
    final response = await _dio.get<List<dynamic>>('/api/market/messages');
    return response.data!.map((e) => MessageOut.fromJson(e as Map<String, dynamic>)).toList();
  }

  /// Message Conversations
  /// `GET /api/market/messages/conversations`
  Future<List<MessageConversationOut>> messageConversations() async {
    final response = await _dio.get<List<dynamic>>('/api/market/messages/conversations');
    return response.data!.map((e) => MessageConversationOut.fromJson(e as Map<String, dynamic>)).toList();
  }

  /// Message Conversation List
  /// `GET /api/market/messages/conversation-list`
  Future<MessageConversationListOut> messageConversationList({
    int? limit,
    int? offset,
  }) async {
    final query = <String, dynamic>{
      'limit': ?limit,
      'offset': ?offset,
    };
    final response = await _dio.get<Map<String, dynamic>>('/api/market/messages/conversation-list', queryParameters: query);
    return MessageConversationListOut.fromJson(response.data!);
  }

  /// Message Conversation
  /// `GET /api/market/messages/conversations/{participant_id}`
  Future<MessageConversationPageOut> messageConversation({
    required int participantId,
    int? beforeId,
    int? limit,
  }) async {
    final query = <String, dynamic>{
      'before_id': ?beforeId,
      'limit': ?limit,
    };
    final response = await _dio.get<Map<String, dynamic>>('/api/market/messages/conversations/$participantId', queryParameters: query);
    return MessageConversationPageOut.fromJson(response.data!);
  }

  /// Send General Message
  /// `POST /api/market/messages/conversations/{participant_id}`
  Future<MessageOut> sendGeneralMessage({
    required int participantId,
    required MessageIn body,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/market/messages/conversations/$participantId', data: body.toJson());
    return MessageOut.fromJson(response.data!);
  }

  /// Opportunity Message Conversation
  /// `GET /api/market/messages/conversations/{participant_id}/opportunity-messages`
  Future<OpportunityMessagePageOut> opportunityMessageConversation({
    required int participantId,
    int? beforeId,
    int? limit,
  }) async {
    final query = <String, dynamic>{
      'before_id': ?beforeId,
      'limit': ?limit,
    };
    final response = await _dio.get<Map<String, dynamic>>('/api/market/messages/conversations/$participantId/opportunity-messages', queryParameters: query);
    return OpportunityMessagePageOut.fromJson(response.data!);
  }

  /// Mark Message Read
  /// `PUT /api/market/messages/{message_id}/read`
  Future<MessageReadOut> markMessageRead({
    required int messageId,
  }) async {
    final response = await _dio.put<Map<String, dynamic>>('/api/market/messages/$messageId/read');
    return MessageReadOut.fromJson(response.data!);
  }

  /// Send Message
  /// `POST /api/market/messages/{listing_id}`
  Future<MessageOut> sendMessage({
    required int listingId,
    required MessageIn body,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/market/messages/$listingId', data: body.toJson());
    return MessageOut.fromJson(response.data!);
  }

  /// Create Message Report
  /// `POST /api/market/messages/{message_id}/reports`
  Future<MessageReportOut> createMessageReport({
    required int messageId,
    required MessageReportIn body,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/market/messages/$messageId/reports', data: body.toJson());
    return MessageReportOut.fromJson(response.data!);
  }

  /// Create Barter Message Report
  /// `POST /api/market/barters/messages/{message_id}/reports`
  Future<MessageReportOut> createBarterMessageReport({
    required int messageId,
    required MessageReportIn body,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/market/barters/messages/$messageId/reports', data: body.toJson());
    return MessageReportOut.fromJson(response.data!);
  }

  /// Create Opportunity Message Report
  /// `POST /api/market/opportunity-messages/{message_id}/reports`
  Future<MessageReportOut> createOpportunityMessageReport({
    required int messageId,
    required MessageReportIn body,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/market/opportunity-messages/$messageId/reports', data: body.toJson());
    return MessageReportOut.fromJson(response.data!);
  }

  /// Barter Page
  /// `GET /api/market/barters/page`
  Future<BarterTransactionPageOut> barterPage({
    int? participantId,
    int? offset,
    int? limit,
  }) async {
    final query = <String, dynamic>{
      'participant_id': ?participantId,
      'offset': ?offset,
      'limit': ?limit,
    };
    final response = await _dio.get<Map<String, dynamic>>('/api/market/barters/page', queryParameters: query);
    return BarterTransactionPageOut.fromJson(response.data!);
  }

  /// Barters
  /// `GET /api/market/barters`
  Future<List<BarterTransactionOut>> barters({
    int? participantId,
  }) async {
    final query = <String, dynamic>{
      'participant_id': ?participantId,
    };
    final response = await _dio.get<List<dynamic>>('/api/market/barters', queryParameters: query);
    return response.data!.map((e) => BarterTransactionOut.fromJson(e as Map<String, dynamic>)).toList();
  }

  /// Mark Barter Message Read
  /// `PUT /api/market/barters/messages/{message_id}/read`
  Future<MessageReadOut> markBarterMessageRead({
    required int messageId,
  }) async {
    final response = await _dio.put<Map<String, dynamic>>('/api/market/barters/messages/$messageId/read');
    return MessageReadOut.fromJson(response.data!);
  }

  /// Mark Barter Event Read
  /// `PUT /api/market/barters/events/{event_id}/read`
  Future<MessageReadOut> markBarterEventRead({
    required int eventId,
  }) async {
    final response = await _dio.put<Map<String, dynamic>>('/api/market/barters/events/$eventId/read');
    return MessageReadOut.fromJson(response.data!);
  }

  /// Barter Listings
  /// `GET /api/market/barter-listings`
  Future<List<BarterListingOut>> barterListings({
    int? offset,
  }) async {
    final query = <String, dynamic>{
      'offset': ?offset,
    };
    final response = await _dio.get<List<dynamic>>('/api/market/barter-listings', queryParameters: query);
    return response.data!.map((e) => BarterListingOut.fromJson(e as Map<String, dynamic>)).toList();
  }

  /// Create Barter
  /// `POST /api/market/barters/{target_listing_id}`
  Future<BarterTransactionOut> createBarter({
    required int targetListingId,
    required BarterProposalIn body,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/market/barters/$targetListingId', data: body.toJson());
    return BarterTransactionOut.fromJson(response.data!);
  }

  /// Barter Offer Action
  /// `POST /api/market/barters/{exchange_id}/offers`
  Future<BarterTransactionOut> barterOfferAction({
    required int exchangeId,
    required BarterActionIn body,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/market/barters/$exchangeId/offers', data: body.toJson());
    return BarterTransactionOut.fromJson(response.data!);
  }

  /// Barter Action
  /// `POST /api/market/barters/{exchange_id}/actions/{action}`
  Future<BarterTransactionOut> barterAction({
    required int exchangeId,
    required String action,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/market/barters/$exchangeId/actions/$action');
    return BarterTransactionOut.fromJson(response.data!);
  }

  /// Barter Message
  /// `POST /api/market/barters/{exchange_id}/messages`
  Future<BarterMessageOut> barterMessage({
    required int exchangeId,
    required BarterMessageIn body,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/market/barters/$exchangeId/messages', data: body.toJson());
    return BarterMessageOut.fromJson(response.data!);
  }

  /// Listing Transaction Page
  /// `GET /api/market/listing-transactions/conversations/{participant_id}`
  Future<ListingTransactionPageOut> listingTransactionPage({
    required int participantId,
    int? limit,
    int? offset,
  }) async {
    final query = <String, dynamic>{
      'limit': ?limit,
      'offset': ?offset,
    };
    final response = await _dio.get<Map<String, dynamic>>('/api/market/listing-transactions/conversations/$participantId', queryParameters: query);
    return ListingTransactionPageOut.fromJson(response.data!);
  }

  /// Report Listing Transaction
  /// `POST /api/market/listing-transactions/listings/{listing_id}`
  Future<ListingTransactionOut> reportListingTransaction({
    required int listingId,
    required ListingTransactionCreateIn body,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/market/listing-transactions/listings/$listingId', data: body.toJson());
    return ListingTransactionOut.fromJson(response.data!);
  }

  /// Act On Listing Transaction
  /// `POST /api/market/listing-transactions/{transaction_id}/actions`
  Future<ListingTransactionOut> actOnListingTransaction({
    required int transactionId,
    required ListingTransactionActionIn body,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/market/listing-transactions/$transactionId/actions', data: body.toJson());
    return ListingTransactionOut.fromJson(response.data!);
  }

  /// Mark Listing Transaction Event Read
  /// `PUT /api/market/listing-transactions/events/{event_id}/read`
  Future<MessageReadOut> markListingTransactionEventRead({
    required int eventId,
  }) async {
    final response = await _dio.put<Map<String, dynamic>>('/api/market/listing-transactions/events/$eventId/read');
    return MessageReadOut.fromJson(response.data!);
  }

  /// Create Listing Report
  /// `POST /api/market/listings/{listing_id}/reports`
  Future<ListingReportOut> createListingReport({
    required int listingId,
    required ListingReportIn body,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/market/listings/$listingId/reports', data: body.toJson());
    return ListingReportOut.fromJson(response.data!);
  }

  /// Member Listing Reports
  /// `GET /api/market/my-reports`
  Future<MemberListingReportPageOut> memberListingReports({
    int? offset,
    int? limit,
  }) async {
    final query = <String, dynamic>{
      'offset': ?offset,
      'limit': ?limit,
    };
    final response = await _dio.get<Map<String, dynamic>>('/api/market/my-reports', queryParameters: query);
    return MemberListingReportPageOut.fromJson(response.data!);
  }

  /// Admin Listing Reports
  /// `GET /api/market/reports/admin`
  Future<ListingReportPageOut> adminListingReports({
    String? status,
    int? offset,
    int? limit,
  }) async {
    final query = <String, dynamic>{
      'status': ?status,
      'offset': ?offset,
      'limit': ?limit,
    };
    final response = await _dio.get<Map<String, dynamic>>('/api/market/reports/admin', queryParameters: query);
    return ListingReportPageOut.fromJson(response.data!);
  }

  /// Review Listing Report
  /// `POST /api/market/reports/{report_id}/admin`
  Future<ListingReportOut> reviewListingReport({
    required int reportId,
    required ListingReportReviewIn body,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>('/api/market/reports/$reportId/admin', data: body.toJson());
    return ListingReportOut.fromJson(response.data!);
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
