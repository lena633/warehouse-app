from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.enums import UserRole
from app.infrastructure.database.models import (
    Product,
    ProductSupplier,
    StockItem,
    Supplier,
    User,
)


async def _sync_sequences(db: AsyncSession) -> None:
    """Синхронизирует автоинкрементные счётчики id в PostgreSQL."""
    for table_name in (
        "users",
        "suppliers",
        "products",
        "stock_items",
        "movements",
        "sales",
    ):
        await db.execute(
            text(
                f"SELECT setval(pg_get_serial_sequence('{table_name}', 'id'), "
                f"COALESCE((SELECT MAX(id) FROM {table_name}), 1))"
            )
        )
    await db.commit()


async def seed_initial_data(db: AsyncSession) -> None:
    existing = (await db.execute(select(Product).limit(1))).scalar_one_or_none()

    if existing:
        await _sync_sequences(db)
        return

    users = [
        User(username="seller_ivan", role=UserRole.SELLER),
        User(username="storekeeper_oleg", role=UserRole.STOREKEEPER),
        User(username="admin_anna", role=UserRole.ADMIN),
    ]

    sup1 = Supplier(name="ТОВ АгроПостачання")
    sup2 = Supplier(name="ФОП Коваленко Опт")
    sup3 = Supplier(name="ТОВ Південь-Трейд")

    db.add_all(users)
    db.add_all([sup1, sup2, sup3])
    await db.flush()

    p1 = Product(
        sku="ART-101",
        name="Кава в зернах Arabica 1 кг",
        category="Напої",
        purchase_price=300,
        sale_price=520,
        min_stock=5,
    )
    p2 = Product(
        sku="ART-102",
        name="Чай зелений листовий 250 г",
        category="Напої",
        purchase_price=90,
        sale_price=160,
        min_stock=10,
    )
    p3 = Product(
        sku="ART-201",
        name="Печиво вівсяне 500 г",
        category="Бакалія",
        purchase_price=45,
        sale_price=85,
        min_stock=8,
    )

    extra_items = [
        ("ART-202", "Цукор білий 1 кг", "Бакалія", 28, 42, 15, 40),
        ("ART-203", "Борошно пшеничне 2 кг", "Бакалія", 34, 52, 10, 25),
        ("ART-204", "Олія соняшникова 1 л", "Бакалія", 55, 79, 12, 30),
        ("ART-205", "Крупа гречана 1 кг", "Бакалія", 32, 49, 10, 18),
        ("ART-206", "Макарони 500 г", "Бакалія", 29, 45, 10, 22),
        ("ART-207", "Рис довгозернистий 1 кг", "Бакалія", 41, 63, 8, 14),
        ("ART-208", "Сіль кам'яна 1 кг", "Бакалія", 14, 24, 15, 50),
        ("ART-103", "Сік яблучний 1 л", "Напої", 36, 58, 10, 6),
        ("ART-104", "Вода мінеральна 1.5 л", "Напої", 15, 26, 20, 45),
        ("ART-105", "Какао-порошок 200 г", "Напої", 48, 75, 5, 12),
        ("ART-106", "Чай чорний 100 пак.", "Напої", 75, 118, 6, 3),
        ("ART-301", "Шоколад чорний 72% 100 г", "Солодощі", 42, 68, 10, 19),
        ("ART-302", "Зефір біло-рожевий 300 г", "Солодощі", 38, 60, 8, 11),
        ("ART-303", "Вафлі шоколадні 250 г", "Солодощі", 27, 44, 10, 28),
        ("ART-304", "Мед квітковий 500 г", "Солодощі", 95, 145, 5, 9),
        ("ART-401", "Молоко 2.5% 1 л", "Молочні продукти", 33, 48, 12, 16),
        ("ART-402", "Масло вершкове 200 г", "Молочні продукти", 68, 96, 8, 5),
        ("ART-403", "Сир Гауда 1 кг", "Молочні продукти", 240, 345, 4, 7),
        ("ART-501", "Серветки 100 шт.", "Господарчі товари", 18, 30, 15, 35),
        ("ART-502", "Засіб для посуду 500 мл", "Господарчі товари", 44, 69, 8, 14),
        ("ART-503", "Пакети для сміття 35 л", "Господарчі товари", 25, 42, 10, 27),
        ("ART-504", "Губки кухонні 5 шт.", "Господарчі товари", 16, 29, 12, 2),
    ]

    extra_products: list[Product] = []
    for sku, name, cat, p_price, s_price, m_stock, _ in extra_items:
        extra_products.append(
            Product(
                sku=sku,
                name=name,
                category=cat,
                purchase_price=p_price,
                sale_price=s_price,
                min_stock=m_stock,
            )
        )

    all_products = [p1, p2, p3, *extra_products]
    db.add_all(all_products)
    await db.flush()

    links = [
        ProductSupplier(
            product_id=p1.id,
            supplier_id=sup1.id,
            supplier_sku="AGRO-COF-1",
            purchase_price=300,
        ),
        ProductSupplier(
            product_id=p1.id,
            supplier_id=sup2.id,
            supplier_sku="KOV-991",
            purchase_price=310,
        ),
        ProductSupplier(
            product_id=p2.id,
            supplier_id=sup2.id,
            supplier_sku="KOV-502",
            purchase_price=90,
        ),
        ProductSupplier(
            product_id=p3.id,
            supplier_id=sup1.id,
            supplier_sku="AGRO-COOK-5",
            purchase_price=45,
        ),
    ]
    for idx, prod in enumerate(extra_products):
        sup = sup1 if idx % 2 == 0 else sup3
        links.append(
            ProductSupplier(
                product_id=prod.id,
                supplier_id=sup.id,
                supplier_sku=f"SUP-{prod.sku}",
                purchase_price=prod.purchase_price,
            )
        )

    db.add_all(links)

    stocks = [
        StockItem(product_id=p1.id, quantity=15),
        StockItem(product_id=p2.id, quantity=4),
        StockItem(product_id=p3.id, quantity=20),
    ]
    for prod, (_, _, _, _, _, _, init_qty) in zip(
        extra_products, extra_items, strict=False
    ):
        stocks.append(StockItem(product_id=prod.id, quantity=init_qty))

    db.add_all(stocks)
    await db.commit()
    await _sync_sequences(db)
