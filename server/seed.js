
const db = require("./db");

// Your restaurant dishes
const dishes = [
    {
        name: "Delicious Pizza",
        category: "Pizza",
        description: "Freshly prepared pizza",
        image: "images/f1.png"
    },
    {
        name: "Delicious Burger",
        category: "Burger",
        description: "Juicy grilled burger",
        image: "images/f2.png"
    },
    {
        name: "Delicious Pasta",
        category: "Pasta",
        description: "Fresh pasta with sauce",
        image: "images/f3.png"
    },
    {
        name: "French Fries",
        category: "Fries",
        description: "Crispy golden fries",
        image: "images/f4.png"
    },
    {
        name: "Tasty Pizza",
        category: "Pizza",
        description: "Cheesy restaurant pizza",
        image: "images/f5.png"
    },
    {
        name: "Delicious Burger Special",
        category: "Burger",
        description: "Special restaurant burger",
        image: "images/f6.png"
    }
];

// Find existing dish
const findDish = db.prepare(
    "SELECT id FROM dishes WHERE name = ?"
);

// Insert new dish
const insertDish = db.prepare(
    "INSERT INTO dishes (name, category, description, image) VALUES (?, ?, ?, ?)"
);

// Insert all dishes using a transaction
const seedAll = db.transaction((list) => {
    let added = 0;

    for (const dish of list) {
        if (findDish.get(dish.name)) {
            continue;
        }

        insertDish.run(
            dish.name,
            dish.category,
            dish.description,
            dish.image
        );

        added++;
    }

    return added;
});

const added = seedAll(dishes);

console.log(`${added} dishes added successfully!`);

db.close();
