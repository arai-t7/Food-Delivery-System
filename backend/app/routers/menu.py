from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.deps import get_current_user
from app.models import Category, MenuItem, User
from app.schemas import CatalogDishOut, MenuItemOut
from app.specials import daily_offers, dish_terms

router = APIRouter(prefix="/api/menu", tags=["menu"])


@router.get("", response_model=list[MenuItemOut])
def list_menu(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return menu_items(db)


@router.get("/catalog", response_model=list[CatalogDishOut])
def catalog_dishes(db: Session = Depends(get_db)):
    query = (
        select(MenuItem.id, MenuItem.restaurant_id, MenuItem.name, MenuItem.description,
               Category.name.label("category"))
        .join(MenuItem.category)
        .where(MenuItem.is_available.is_(True))
        .order_by(MenuItem.restaurant_id, Category.sort_order, MenuItem.id)
    )
    return db.execute(query).mappings().all()


@router.get("/{restaurant_id}", response_model=list[MenuItemOut])
def restaurant_menu(restaurant_id: int, db: Session = Depends(get_db)):
    return menu_items(db, restaurant_id)


def menu_items(db: Session, restaurant_id: int | None = None):
    query = (
        select(MenuItem)
        .join(MenuItem.category)
        .where(MenuItem.is_available.is_(True))
        .options(selectinload(MenuItem.category))
        .order_by(Category.sort_order, MenuItem.id)
    )
    if restaurant_id is not None:
        query = query.where(MenuItem.restaurant_id == restaurant_id)
    rows = db.scalars(query).all()
    offers, until = daily_offers(db, {item.restaurant_id for item in rows})
    menu = []
    for item in rows:
        price, special = dish_terms(item, offers)
        menu.append(MenuItemOut(
            id=item.id, category=item.category.name, quiz_profile=item.category.quiz_profile,
            name=item.name, description=item.description, price=price, base_price=item.price,
            special=special, special_until=until if special else None,
            tone=item.tone, image=item.image, kind=item.category.kind,
        ))
    return menu
