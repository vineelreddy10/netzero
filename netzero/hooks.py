app_name = "netzero"
app_title = "Netzero"
app_publisher = "vineel"
app_description = "net zero"
app_email = "vineelreddykamireddy@gmail.com"
app_license = "mit"

# Apps
# ------------------

# required_apps = []

# Each item in the list will be shown as an app in the apps page
# add_to_apps_screen = [
# 	{
# 		"name": "netzero",
# 		"logo": "/assets/netzero/logo.png",
# 		"title": "Netzero",
# 		"route": "/netzero",
# 		"has_permission": "netzero.api.permission.has_app_permission"
# 	}
# ]

# Includes in <head>
# ------------------

# include js, css files in header of desk.html
app_include_css = "/assets/netzero/dashboard/assets/index.css"
app_include_js = "/assets/netzero/dashboard/assets/index.js"

# include js, css files in header of web template
# web_include_css = "/assets/netzero/css/netzero.css"
# web_include_js = "/assets/netzero/js/netzero.js"

# include custom scss in every website theme (without file extension ".scss")
# website_theme_scss = "netzero/public/scss/website"

# include js, css files in header of web form
# webform_include_js = {"doctype": "public/js/doctype.js"}
# webform_include_css = {"doctype": "public/css/doctype.css"}

# include js in page
# page_js = {"page" : "public/js/file.js"}

# include js in doctype views
# doctype_js = {"doctype" : "public/js/doctype.js"}
# doctype_list_js = {"doctype" : "public/js/doctype_list.js"}
# doctype_tree_js = {"doctype" : "public/js/doctype_tree.js"}
# doctype_calendar_js = {"doctype" : "public/js/doctype_calendar.js"}

# Svg Icons
# ------------------
# include app icons in desk
# app_include_icons = "netzero/public/icons.svg"

# Home Pages
# ----------

# application home page (will override Website Settings)
# home_page = "login"

# website user home page (by Role)
# role_home_page = {
# 	"Role": "home_page"
# }

# Generators
# ----------

# automatically create page for each record of this doctype
# website_generators = ["Web Page"]

# automatically load and sync documents of this doctype from downstream apps
# importable_doctypes = [doctype_1]

# Jinja
# ----------

# add methods and filters to jinja environment
# jinja = {
# 	"methods": "netzero.utils.jinja_methods",
# 	"filters": "netzero.utils.jinja_filters"
# }

# Installation
# ------------

# before_install = "netzero.install.before_install"
# after_install = "netzero.install.after_install"

# Uninstallation
# ------------

# before_uninstall = "netzero.uninstall.before_uninstall"
# after_uninstall = "netzero.uninstall.after_uninstall"

# Integration Setup
# ------------------
# To set up dependencies/integrations with other apps
# Name of the app being installed is passed as an argument

# before_app_install = "netzero.utils.before_app_install"
# after_app_install = "netzero.utils.after_app_install"

# Integration Cleanup
# -------------------
# To clean up dependencies/integrations with other apps
# Name of the app being uninstalled is passed as an argument

# before_app_uninstall = "netzero.utils.before_app_uninstall"
# after_app_uninstall = "netzero.utils.after_app_uninstall"

# Build
# ------------------
# To hook into the build process

# after_build = "netzero.build.after_build"

# Desk Notifications
# ------------------
# See frappe.core.notifications.get_notification_config

# notification_config = "netzero.notifications.get_notification_config"

# Permissions
# -----------
# Permissions evaluated in scripted ways

permission_query_conditions = {
	"Data Upload": "netzero.services.tenant_service.scope_query_data_upload",
	"Company Emission Factor Override": "netzero.services.tenant_service.scope_query_override",
	"ImpersonationLog": "netzero.services.tenant_service.scope_query_impersonation_log",
}

has_permission = {
	"Data Upload": "netzero.services.tenant_service.has_permission_data_upload",
	"Company Emission Factor Override": "netzero.services.tenant_service.has_permission_override",
	"ImpersonationLog": "netzero.services.tenant_service.has_permission_impersonation_log",
}

# Document Events
# ---------------
# Hook on document methods and events

doc_events = {
	"Company": {
		"validate": "netzero.hooks_company.validate_company_status",
		"on_update": "netzero.hooks_company.on_company_update",
	},
	"Data Upload": {
		"validate": "netzero.hooks_upload.validate_upload",
	},
	"Company Emission Factor Override": {
		"validate": "netzero.hooks_override.validate_override",
	},
}

# Scheduled Tasks
# ---------------

scheduler_events = {
	"daily": [
		"netzero.hooks_scheduler.daily_cleanup",
	],
}

# Testing
# -------

# before_tests = "netzero.install.before_tests"

# Extend DocType Class
# ------------------------------
#
# Specify custom mixins to extend the standard doctype controller.
# extend_doctype_class = {
# 	"Task": "netzero.custom.task.CustomTaskMixin"
# }

# Overriding Methods
# ------------------------------
#
# override_whitelisted_methods = {
# 	"frappe.desk.doctype.event.event.get_events": "netzero.event.get_events"
# }
#
# each overriding function accepts a `data` argument;
# generated from the base implementation of the doctype dashboard,
# along with any modifications made in other Frappe apps
# override_doctype_dashboards = {
# 	"Task": "netzero.task.get_dashboard_data"
# }

# exempt linked doctypes from being automatically cancelled
#
# auto_cancel_exempted_doctypes = ["Auto Repeat"]

# Ignore links to specified DocTypes when deleting documents
# -----------------------------------------------------------

# ignore_links_on_delete = ["Communication", "ToDo"]

# Request Events
# ----------------
before_request = ["netzero.hooks_before_request.set_company_context"]
# after_request = ["netzero.utils.after_request"]

# Job Events
# ----------
# before_job = ["netzero.utils.before_job"]
# after_job = ["netzero.utils.after_job"]

# User Data Protection
# --------------------

# user_data_fields = [
# 	{
# 		"doctype": "{doctype_1}",
# 		"filter_by": "{filter_by}",
# 		"redact_fields": ["{field_1}", "{field_2}"],
# 		"partial": 1,
# 	},
# 	{
# 		"doctype": "{doctype_2}",
# 		"filter_by": "{filter_by}",
# 		"partial": 1,
# 	},
# 	{
# 		"doctype": "{doctype_3}",
# 		"strict": False,
# 	},
# 	{
# 		"doctype": "{doctype_4}"
# 	}
# ]

# Authentication and authorization
# --------------------------------

# auth_hooks = [
# 	"netzero.auth.validate"
# ]

# Automatically update python controller files with type annotations for this app.
export_python_type_annotations = True

# Require all whitelisted methods to have type annotations
require_type_annotated_api_methods = True

# default_log_clearing_doctypes = {
# 	"Logging DocType Name": 30  # days to retain logs
# }

# Translation
# ------------
# List of apps whose translatable strings should be excluded from this app's translations.
# ignore_translatable_strings_from = []


website_route_rules = [{'from_route': '/dashboard/<path:app_path>', 'to_route': 'dashboard'},]

fixtures = [
    {"dt": "Role", "filters": [["name", "in", ["NetZero Superadmin", "Company Admin", "Company User", "Viewer"]]]},
    {"dt": "Custom Field", "filters": [["dt", "in", ["Company", "Emission Factor", "Data Upload"]]]},
]