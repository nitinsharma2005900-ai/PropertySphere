export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'PropertySphere REST API',
    version: '1.0.0',
    description:
      'Property Listings, Rental Lifecycle & Facility Management Platform API. Implements RBAC, concurrency-safe lease activation, sandbox payments/e-sign, and document security.',
  },
  servers: [
    { url: 'http://localhost:4000/api/v1', description: 'Local Development' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/auth/register': {
      post: { tags: ['Auth'], summary: 'Register a new user account', responses: { '201': { description: 'User registered' } } },
    },
    '/auth/login': {
      post: { tags: ['Auth'], summary: 'Authenticate and receive JWT access + refresh tokens', responses: { '200': { description: 'Authenticated' } } },
    },
    '/auth/refresh': {
      post: { tags: ['Auth'], summary: 'Rotate refresh token and issue new access token', responses: { '200': { description: 'Tokens rotated' } } },
    },
    '/auth/logout': {
      post: { tags: ['Auth'], summary: 'Revoke all active refresh tokens for current user', responses: { '200': { description: 'Logged out' } } },
    },
    '/properties': {
      get: { tags: ['Properties'], summary: 'List properties scoped by role', responses: { '200': { description: 'Property list' } } },
      post: { tags: ['Properties'], summary: 'Create a property (Owner/Admin)', responses: { '201': { description: 'Property created' } } },
    },
    '/properties/{id}/units': {
      post: { tags: ['Properties'], summary: 'Add a unit to a property (Owner/Admin)', responses: { '201': { description: 'Unit created' } } },
    },
    '/listings': {
      get: { tags: ['Listings'], summary: 'Public paginated property search with filters', responses: { '200': { description: 'Listings' } } },
      post: { tags: ['Listings'], summary: 'Publish a listing (Owner/Broker/Admin)', responses: { '201': { description: 'Listing created' } } },
    },
    '/lifecycle/inquiries': {
      get: { tags: ['Lifecycle'], summary: 'List inquiries', responses: { '200': { description: 'Inquiries' } } },
      post: { tags: ['Lifecycle'], summary: 'Submit a property inquiry', responses: { '201': { description: 'Inquiry created' } } },
    },
    '/lifecycle/visits': {
      get: { tags: ['Lifecycle'], summary: 'List site visits', responses: { '200': { description: 'Site visits' } } },
      post: { tags: ['Lifecycle'], summary: 'Schedule a site visit with conflict detection', responses: { '201': { description: 'Visit scheduled' } } },
    },
    '/lifecycle/applications': {
      get: { tags: ['Lifecycle'], summary: 'List rental applications', responses: { '200': { description: 'Applications' } } },
      post: { tags: ['Lifecycle'], summary: 'Submit rental application (duplicate-protected)', responses: { '201': { description: 'Application submitted' } } },
    },
    '/leases/from-application': {
      post: { tags: ['Leases'], summary: 'Create draft lease from approved application', responses: { '201': { description: 'Draft lease created' } } },
    },
    '/leases/{id}/send-esign': {
      post: { tags: ['Leases'], summary: 'Send lease for sandbox e-signature', responses: { '200': { description: 'Envelope sent' } } },
    },
    '/leases/{id}/complete-esign': {
      post: { tags: ['Leases'], summary: 'Complete sandbox e-signature as tenant', responses: { '200': { description: 'Signed' } } },
    },
    '/leases/{id}/activate': {
      post: { tags: ['Leases'], summary: 'Activate signed lease inside serializable transaction', responses: { '200': { description: 'Lease activated' }, '409': { description: 'Overlapping lease conflict' } } },
    },
    '/leases/{id}/renew': {
      post: { tags: ['Leases'], summary: 'Renew an active lease', responses: { '200': { description: 'Lease renewed' } } },
    },
    '/leases/{id}/terminate': {
      post: { tags: ['Leases'], summary: 'Terminate lease and settle security deposit', responses: { '200': { description: 'Lease terminated' } } },
    },
    '/leases/{id}/pdf': {
      get: { tags: ['Leases'], summary: 'Download Lease Agreement PDF', responses: { '200': { description: 'PDF binary' } } },
    },
    '/finance/rent-schedules': {
      get: { tags: ['Finance'], summary: 'List rent schedules', responses: { '200': { description: 'Rent schedules' } } },
    },
    '/finance/payments/initiate': {
      post: { tags: ['Finance'], summary: 'Initiate idempotent rent/deposit payment', responses: { '201': { description: 'Order created' } } },
    },
    '/finance/payments/{id}/confirm-sandbox': {
      post: { tags: ['Finance'], summary: 'Confirm sandbox payment and settle rent schedule', responses: { '200': { description: 'Payment succeeded' } } },
    },
    '/finance/payments/{id}/receipt': {
      get: { tags: ['Finance'], summary: 'Download Payment Receipt PDF', responses: { '200': { description: 'PDF receipt' } } },
    },
    '/maintenance': {
      get: { tags: ['Maintenance'], summary: 'List maintenance requests', responses: { '200': { description: 'Tickets' } } },
      post: { tags: ['Maintenance'], summary: 'Create maintenance ticket', responses: { '201': { description: 'Ticket created' } } },
    },
    '/documents/{id}/signed-url': {
      get: { tags: ['Documents'], summary: 'Generate expiring HMAC signed download URL', responses: { '200': { description: 'Signed URL' } } },
    },
    '/analytics/portfolio': {
      get: { tags: ['Analytics'], summary: 'Get portfolio KPIs and Python analytics metrics', responses: { '200': { description: 'Portfolio analytics' } } },
    },
  },
};
