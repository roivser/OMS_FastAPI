from fastapi import FastAPI

app = FastAPI(title="Order Management System")


@app.get("/ping")
async def ping():
    return {"message": "pong"}


@app.get("/health")
async def health():
    return {"message": "healthy"}


if __name__  == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)