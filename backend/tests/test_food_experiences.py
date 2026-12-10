import unittest
from datetime import date, timedelta

from fastapi import HTTPException
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.database import Base
from app.models import MenuItem, Restaurant, User
from app.routers.cart import add_dishes, get_cart
from app.routers.menu import catalog_dishes
from app.routers.orders import checkout, one_order
from app.schemas import CheckoutIn
from app.seed import seed
from app.specials import daily_offers


class FoodExperiencesTest(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://")
        Base.metadata.create_all(self.engine)
        self.db = Session(self.engine)
        self.addCleanup(self.engine.dispose)
        self.addCleanup(self.db.close)
        seed(self.db)
        self.restaurant = self.db.get(Restaurant, 1)
        self.client = User(email="guest@example.com", phone="123456", full_name="Guest",
                           role="client", password_hash="unused")
        self.db.add(self.client)
        self.db.commit()

    def test_catalog_search_lists_only_available_dishes_with_their_restaurant(self):
        hidden = self.db.scalar(select(MenuItem).where(MenuItem.name == "Шурпа"))
        hidden.is_available = False
        self.db.commit()
        rows = catalog_dishes(self.db)
        self.assertNotIn(hidden.id, [row["id"] for row in rows])
        lagman = next(row for row in rows if row["name"] == "Лагман")
        self.assertEqual((lagman["restaurant_id"], lagman["category"]), (self.restaurant.id, "Супы"))
        self.assertIn("лапша", lagman["description"])

    def test_rotation_availability_and_settings_survive_restart(self):
        today = date(2026, 12, 10)
        current, until = daily_offers(self.db, [1], today)
        following, _ = daily_offers(self.db, [1], today + timedelta(days=1))
        self.assertEqual(len(current), 1)
        self.assertEqual(len(following), 1)
        self.assertNotEqual(current, following)
        self.assertEqual(until.date(), today + timedelta(days=1))
        self.assertEqual(until.hour, 0)
        self.db.get(MenuItem, next(iter(current))).is_available = False
        self.db.commit()
        self.assertEqual(daily_offers(self.db, [1], today)[0], following)
        self.restaurant.features.challenge_enabled = False
        self.db.commit()
        seed(self.db)
        self.assertFalse(daily_offers(self.db, [1], today)[0])
        self.assertEqual(len(self.db.scalars(select(MenuItem).where(MenuItem.challenge_extra != "")).all()), 2)

    def test_changed_offer_needs_confirmation_and_order_keeps_promised_terms(self):
        offer_id = next(iter(daily_offers(self.db, [1])[0]))
        dish = self.db.get(MenuItem, offer_id)
        cart = add_dishes(self.db, self.client, {offer_id: 2})
        self.assertEqual(cart["total"], (dish.challenge_price or dish.price) * 2)
        self.assertEqual(cart["items"][0]["special"], dish.challenge_extra)
        self.restaurant.features.split_enabled = False
        dish.challenge_extra = "Дополнительный сыр"
        dish.challenge_price = 1200
        self.db.commit()
        with self.assertRaises(HTTPException) as caught:
            checkout(CheckoutIn(address="Тестовая улица", quote=cart["quote"]), self.db, self.client)
        self.assertEqual(caught.exception.status_code, 409)
        self.db.rollback()
        updated = get_cart(self.db, self.client)
        self.assertFalse(updated["split_enabled"])
        order = checkout(CheckoutIn(address="Тестовая улица", quote=updated["quote"]), self.db, self.client)
        self.assertEqual(order["total"], 2400)
        self.assertEqual(order["items"][0]["special"], dish.challenge_extra)
        self.assertEqual(get_cart(self.db, self.client)["items"], [])
        dish.challenge_extra = "Другой соус"
        self.db.commit()
        saved = one_order(order["id"], self.db, self.client)
        self.assertEqual(saved["items"][0]["special"], "Дополнительный сыр")
