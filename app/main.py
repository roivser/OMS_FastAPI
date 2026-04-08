from fastapi import FastAPI

app = FastAPI(title="Order Management System")


@app.get("/ping")
def ping():
    return {"message": "pong"}


@app.get("/health")
def health():
    return {"message": "healthy"}


if __name__  == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="localhost", port=8000, reload=True)