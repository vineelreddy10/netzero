import frappe
from frappe.utils import get_system_timezone

no_cache = 1


def get_context():
	if frappe.session.user == "Guest":
		frappe.redirect_to_login()

	csrf_token = frappe.sessions.get_csrf_token()

	user_info = frappe._dict(
		user=frappe.session.user,
		full_name=frappe.utils.get_fullname(),
		user_image=frappe.db.get_value("User", frappe.session.user, "user_image") or "",
	)

	context = frappe._dict()
	context.boot = get_boot()
	context.boot.csrf_token = csrf_token
	context.user_info = frappe.as_json(user_info)
	return context


@frappe.whitelist(methods=["POST"], allow_guest=True)
def get_context_for_dev():
	if not frappe.conf.developer_mode:
		frappe.throw("This method is only meant for developer mode")
	return get_boot()


def get_boot():
	return frappe._dict(
		{
			"frappe_version": frappe.__version__,
			"site_name": frappe.local.site,
			"read_only_mode": frappe.flags.read_only,
			"system_timezone": get_system_timezone(),
		}
	)
