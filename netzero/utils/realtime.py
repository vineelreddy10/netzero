import frappe
import json


def emit_progress(percent, description, status="Running", task_id=None, user=None, title="Progress", doc_name=None):
    """Publish a realtime progress update for background jobs.

    Events are routed to the target user's room via ``user=``. The
    frontend Socket.IO client authenticates with the SID from the
    session, ensuring the event reaches the correct browser tab.
    """
    if not task_id:
        return

    if not user:
        user = frappe.session.user

    msg = {
        "percent": percent,
        "description": description,
        "status": status,
        "task_id": task_id,
        "title": title,
        "doc_name": doc_name,
    }

    frappe.publish_realtime(event=task_id, message=msg)

    cache_key = f"active_realtime_tasks:{user}"
    terminal = ["Success", "Failed"]
    if status in terminal:
        frappe.cache().hdel(cache_key, task_id)
    else:
        frappe.cache().hset(cache_key, task_id, json.dumps(msg))

    frappe.db.commit()
