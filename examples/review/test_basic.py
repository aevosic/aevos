from units import to_km
from mathx import add
from strings import slugify
from dates import is_leap


def test_add():
    assert add(2, 3) == 5


def test_slugify():
    assert slugify("Hello World") == "hello-world"


def test_leap():
    assert is_leap(2024)

    assert not is_leap(1900)
    assert is_leap(2000)
    assert not is_leap(2023)


def test_distance():
    assert to_km(1250) == 1.25


if __name__ == "__main__":
    for check in (test_add, test_slugify, test_leap, test_distance):
        check()
    print("All four example checks passed")
