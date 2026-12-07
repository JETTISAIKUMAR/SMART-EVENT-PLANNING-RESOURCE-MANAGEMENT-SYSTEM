from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    VenueViewSet,
    EventViewSet,
    ResourceViewSet,
    ResourceAllocationViewSet,
    AttendeeViewSet,
    AttendanceViewSet,
    VendorViewSet,
    VendorContractViewSet,
    VendorAssignmentViewSet,
    VendorNotificationViewSet,
    TicketViewSet,
    BudgetViewSet,
    ExpenseViewSet,
    SponsorshipViewSet,
    NotificationViewSet,
    DashboardView,
    OrganizerSummaryView,
    ReportsView,
    EventReportView,
    AttendeeReportView,
    BudgetReportView,
    VendorReportView,
    ReportExportCsvView,
    ReportExportPdfView,
    HealthView,
    AnalyticsDashboardView,
    ResourceOptimizationDashboardView,
    ResourceAvailabilityView,
    ResourceUtilizationView,
    ResourceUnusedView,
    ResourceConflictsView,
    ResourceRecommendationsView,
    ResourceOptimizationAllocateView,
    VenueAvailabilityView,
    OperationalForecastingDashboardView,
    ForecastingAttendanceView,
    ForecastingVenuesView,
    ForecastingEquipmentView,
    ForecastingResourcesView,
)

router = DefaultRouter()
router.register(r'venues', VenueViewSet, basename='venue')
router.register(r'events', EventViewSet, basename='event')
router.register(r'resources', ResourceViewSet, basename='resource')
router.register(r'allocations', ResourceAllocationViewSet, basename='allocation')
router.register(r'attendees', AttendeeViewSet, basename='attendee')
router.register(r'attendance', AttendanceViewSet, basename='attendance')
router.register(r'vendors', VendorViewSet, basename='vendor')
router.register(r'vendor-contracts', VendorContractViewSet, basename='vendor-contract')
router.register(r'vendor-assignments', VendorAssignmentViewSet, basename='vendor-assignment')
router.register(r'vendor-notifications', VendorNotificationViewSet, basename='vendor-notification')
router.register(r'tickets', TicketViewSet, basename='ticket')
router.register(r'budgets', BudgetViewSet, basename='budget')
router.register(r'expenses', ExpenseViewSet, basename='expense')
router.register(r'sponsorships', SponsorshipViewSet, basename='sponsorship')
router.register(r'notifications', NotificationViewSet, basename='notification')

urlpatterns = [
    path('analytics/', AnalyticsDashboardView.as_view(), name='analytics-dashboard'),
    path('dashboard/analytics/', AnalyticsDashboardView.as_view(), name='dashboard-analytics'),
    path('dashboard/organizer-summary/', OrganizerSummaryView.as_view(), name='organizer-summary'),
    path('dashboard/', DashboardView.as_view(), name='dashboard'),
    path('reports/events/', EventReportView.as_view(), name='reports-events'),
    path('reports/attendees/', AttendeeReportView.as_view(), name='reports-attendees'),
    path('reports/budgets/', BudgetReportView.as_view(), name='reports-budgets'),
    path('reports/vendors/', VendorReportView.as_view(), name='reports-vendors'),
    path('reports/export/csv/', ReportExportCsvView.as_view(), name='reports-export-csv'),
    path('reports/export/pdf/', ReportExportPdfView.as_view(), name='reports-export-pdf'),
    path('reports/', ReportsView.as_view(), name='reports'),
    path('health/', HealthView.as_view(), name='health'),
    # Milestone 4 - Day 3: Resource Utilization Optimization Endpoints
    path('resources/availability/', ResourceAvailabilityView.as_view(), name='resources-availability'),
    path('resources/utilization/', ResourceUtilizationView.as_view(), name='resources-utilization'),
    path('resources/unused/', ResourceUnusedView.as_view(), name='resources-unused'),
    path('resources/conflicts/', ResourceConflictsView.as_view(), name='resources-conflicts'),
    path('resources/recommendations/', ResourceRecommendationsView.as_view(), name='resources-recommendations'),
    path('resources/optimization/allocate/', ResourceOptimizationAllocateView.as_view(), name='resources-optimization-allocate'),
    path('resources/optimization/', ResourceOptimizationDashboardView.as_view(), name='resources-optimization'),
    path('resource-optimization/', ResourceOptimizationDashboardView.as_view(), name='resource-optimization-dashboard'),
    path('venues/availability/', VenueAvailabilityView.as_view(), name='venues-availability'),
    # Milestone 4 - Day 4: Operational Forecasting Endpoints
    path('forecasting/attendance/', ForecastingAttendanceView.as_view(), name='forecasting-attendance'),
    path('forecasting/venues/', ForecastingVenuesView.as_view(), name='forecasting-venues'),
    path('forecasting/equipment/', ForecastingEquipmentView.as_view(), name='forecasting-equipment'),
    path('forecasting/resources/', ForecastingResourcesView.as_view(), name='forecasting-resources'),
    path('forecasting/summary/', OperationalForecastingDashboardView.as_view(), name='forecasting-summary'),
    path('forecasting/', OperationalForecastingDashboardView.as_view(), name='forecasting-dashboard'),
    path('', include(router.urls)),
]
