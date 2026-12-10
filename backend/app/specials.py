from collections import defaultdict
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import MenuItem, RestaurantFeatures

MENU_TIMEZONE = ZoneInfo("Asia/Almaty")


def daily_offers(db: Session, restaurant_ids=None, today: date | None = None):
    """One available dish per participating restaurant, in a stable daily rotation."""
    day = today or datetime.now(MENU_TIMEZONE).date()
    tomorrow = datetime.combine(day + timedelta(days=1), time.min, MENU_TIMEZONE)
    query = (
        select(MenuItem.restaurant_id, MenuItem.id)
        .join(RestaurantFeatures, RestaurantFeatures.restaurant_id == MenuItem.restaurant_id)
        .where(RestaurantFeatures.challenge_enabled.is_(True), MenuItem.is_available.is_(True),
               MenuItem.challenge_extra != "")
        .order_by(MenuItem.restaurant_id, MenuItem.id)
    )
    if restaurant_ids is not None:
        query = query.where(MenuItem.restaurant_id.in_(restaurant_ids))
    by_restaurant = defaultdict(list)
    for restaurant_id, dish_id in db.execute(query):
        by_restaurant[restaurant_id].append(dish_id)
    return {ids[day.toordinal() % len(ids)] for ids in by_restaurant.values()}, tomorrow


def dish_terms(dish: MenuItem, offers: set[int]):
    if dish.id in offers:
        return dish.challenge_price or dish.price, dish.challenge_extra
    return dish.price, ""
