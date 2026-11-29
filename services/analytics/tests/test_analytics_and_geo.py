import time
from fastapi.testclient import TestClient
from app.main import app
from app.geospatial import haversine_km

client = TestClient(app)


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_portfolio_analytics_success():
    res = client.post(
        "/api/v1/analytics/portfolio",
        json={
            "total_units": 10,
            "occupied_units": 8,
            "annual_gross_rent_inr": 12000000,
            "property_valuation_inr": 250000000,
            "arrears_inr": 185000,
            "maintenance_cost_inr": 420000,
            "assumed_cap_rate_pct": 4.0,
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["occupancy_rate_pct"] == 80.0
    assert data["gross_rental_yield_pct"] == 4.8
    assert data["assumptions"]["currency"] == "INR"


def test_portfolio_analytics_invalid_occupied_exceeds_total():
    res = client.post(
        "/api/v1/analytics/portfolio",
        json={
            "total_units": 5,
            "occupied_units": 6,
            "annual_gross_rent_inr": 1000000,
            "property_valuation_inr": 50000000,
        },
    )
    assert res.status_code == 400
    assert "occupied_units" in res.json()["detail"]


def test_portfolio_analytics_zero_valuation_rejected():
    res = client.post(
        "/api/v1/analytics/portfolio",
        json={
            "total_units": 5,
            "occupied_units": 2,
            "annual_gross_rent_inr": 1000000,
            "property_valuation_inr": 0,
        },
    )
    assert res.status_code == 422


def test_haversine_mumbai_to_pune():
    dist = haversine_km(19.0607, 72.8265, 18.5362, 73.8940)
    assert 115.0 <= dist <= 135.0


def test_geo_search_radius_and_filters():
    sample_items = [
        {
            "id": "u1",
            "name": "The Veranda",
            "city": "Mumbai",
            "locality": "Bandra West",
            "latitude": 19.0607,
            "longitude": 72.8265,
            "monthly_rent_inr": 155000,
            "area_sq_ft": 2100,
            "bhk": 3,
        },
        {
            "id": "u2",
            "name": "Aurelia",
            "city": "Pune",
            "locality": "Koregaon Park",
            "latitude": 18.5362,
            "longitude": 73.8940,
            "monthly_rent_inr": 140000,
            "area_sq_ft": 3600,
            "bhk": 4,
        },
    ]
    res = client.post(
        "/api/v1/geo/search",
        json={
            "center_lat": 19.0607,
            "center_lon": 72.8265,
            "radius_km": 25.0,
            "items": sample_items,
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert len(body) == 1
    assert body[0]["id"] == "u1"
    assert body[0]["distance_km"] == 0.0


def test_geo_search_performance_benchmark():
    items = [
        {
            "id": f"u-{i}",
            "name": f"Prop {i}",
            "city": "Mumbai",
            "locality": "Bandra",
            "latitude": 19.06 + (i % 100) * 0.001,
            "longitude": 72.82 + (i % 100) * 0.001,
            "monthly_rent_inr": 120000 + i * 10,
            "area_sq_ft": 1800,
            "bhk": 3,
        }
        for i in range(1000)
    ]
    t0 = time.perf_counter()
    res = client.post(
        "/api/v1/geo/search",
        json={"center_lat": 19.06, "center_lon": 72.82, "radius_km": 10.0, "items": items},
    )
    elapsed_ms = (time.perf_counter() - t0) * 1000
    assert res.status_code == 200
    assert elapsed_ms < 250.0
