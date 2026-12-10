from hashlib import sha256
import json

from sqlalchemy.orm import Session

from app.models import STATUS_LABELS, CartItem, Order, RestaurantFeatures
from app.specials import daily_offers, dish_terms


def cart_payload(db: Session, rows: list[CartItem]) -> dict:
    restaurant_ids = {row.menu_item.restaurant_id for row in rows}
    offers, _ = daily_offers(db, restaurant_ids) if rows else (set(), None)
    features = db.get(RestaurantFeatures, rows[0].menu_item.restaurant_id) if rows else None
    items = []
    total = 0
    count = 0
    for row in rows:
        price, special = dish_terms(row.menu_item, offers)
        line_total = price * row.quantity
        total += line_total
        count += row.quantity
        items.append(
            {
                "id": row.id,
                "menu_item_id": row.menu_item_id,
                "name": row.menu_item.name,
                "price": price,
                "special": special,
                "quantity": row.quantity,
                "line_total": line_total,
            }
        )
    quote = sha256(json.dumps(items, sort_keys=True).encode()).hexdigest()
    return {"items": items, "total": total, "count": count, "quote": quote,
            "split_enabled": bool(features and features.split_enabled)}


def order_payload(order: Order) -> dict:
    return {
        "id": order.id,
        "number": order.number,
        "restaurant_id": order.restaurant_id,
        "status": order.status,
        "status_label": STATUS_LABELS.get(order.status, order.status),
        "address": order.address,
        "comment": order.comment,
        "total": order.total,
        "created_at": order.created_at,
        "customer_name": order.user.full_name,
        "customer_phone": order.user.phone,
        "items": [
            {
                "name": item.name,
                "price": item.price,
                "special": item.special,
                "quantity": item.quantity,
                "line_total": item.price * item.quantity,
            }
            for item in order.items
        ],
    }
