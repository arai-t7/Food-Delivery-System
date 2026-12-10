from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, model_validator


class RegisterIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=6, max_length=32)
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=6, max_length=128)


class LoginIn(BaseModel):
    email: str
    password: str


class UserOut(BaseModel):
    id: int
    full_name: str
    email: str
    phone: str
    role: str

    model_config = {"from_attributes": True}


class AuthOut(BaseModel):
    token: str
    user: UserOut


QuizProfile = Literal["", "fresh", "comfort", "hearty", "sweet", "refreshing"]


class CatalogDishOut(BaseModel):
    id: int
    restaurant_id: int
    name: str
    description: str
    category: str


class MenuItemOut(BaseModel):
    quiz_profile: QuizProfile = ""
    base_price: int
    special: str = ""
    special_until: datetime | None = None
    image: str = ""
    kind: str = "other"
    id: int
    category: str
    name: str
    description: str
    price: int
    tone: str


class CartAddIn(BaseModel):
    menu_item_id: int
    quantity: int = Field(default=1, ge=1, le=20)


class CartQtyIn(BaseModel):
    quantity: int = Field(ge=0, le=20)


class CartLineOut(BaseModel):
    special: str = ""
    id: int
    menu_item_id: int
    name: str
    price: int
    quantity: int
    line_total: int


class CartOut(BaseModel):
    quote: str
    split_enabled: bool
    items: list[CartLineOut]
    total: int
    count: int


class CheckoutIn(BaseModel):
    quote: str | None = Field(default=None, pattern=r"^[0-9a-f]{64}$")
    address: str = Field(min_length=8, max_length=240)
    comment: str = Field(default="", max_length=400)


class OrderItemOut(BaseModel):
    special: str = ""
    name: str
    price: int
    quantity: int
    line_total: int


class OrderOut(BaseModel):
    restaurant_id: int | None = None
    id: int
    number: str
    status: str
    status_label: str
    address: str
    comment: str
    total: int
    created_at: datetime
    customer_name: str
    customer_phone: str
    items: list[OrderItemOut]


class StatusIn(BaseModel):
    status: str


class RestaurantIn(BaseModel):
    model_config = {"str_strip_whitespace": True}

    name: str = Field(min_length=1, max_length=120)
    description: str = Field(min_length=1, max_length=4000)
    address: str = Field(min_length=1, max_length=240)
    phone: str = Field(min_length=6, max_length=32)
    opening_hours: str = Field(min_length=1, max_length=120)
    logo: str = Field(default="", max_length=2048, pattern=r"^(https?://\S+)?$")


class FeatureFlags(BaseModel):
    quiz_enabled: bool
    challenge_enabled: bool
    split_enabled: bool
    model_config = {"from_attributes": True}


class RestaurantOut(RestaurantIn):
    features: FeatureFlags
    id: int
    model_config = {"from_attributes": True}


class RestaurantRegisterIn(RegisterIn):
    restaurant: RestaurantIn


class CategoryIn(BaseModel):
    model_config = {"str_strip_whitespace": True}

    name: str = Field(min_length=1, max_length=80)
    quiz_profile: QuizProfile = ""
    kind: Literal["other", "drink", "salad", "first", "main"] = "other"


class CategoryOut(CategoryIn):
    id: int
    restaurant_id: int
    created_at: datetime
    updated_at: datetime
    model_config = {"from_attributes": True}


class DishIn(BaseModel):
    model_config = {"str_strip_whitespace": True}

    name: str = Field(min_length=1, max_length=120)
    description: str = Field(min_length=1, max_length=4000)
    price: int = Field(ge=1, le=100000000)
    category_id: int
    image: str = Field(default="", max_length=2048, pattern=r"^(https?://\S+)?$")
    is_available: bool = True
    challenge_extra: str = Field(default="", max_length=160)
    challenge_price: int | None = Field(default=None, ge=1, le=100000000)

    @model_validator(mode="after")
    def check_challenge(self):
        if self.challenge_price is not None and not self.challenge_extra:
            raise ValueError("Укажите особенность блюда дня.")
        return self


class DishOut(DishIn):
    id: int
    restaurant_id: int
    model_config = {"from_attributes": True}


class CartSetIn(BaseModel):
    menu_item_ids: list[int] = Field(min_length=1, max_length=4)
