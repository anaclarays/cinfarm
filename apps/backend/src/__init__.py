from flask import Flask
<<<<<<< HEAD
from .extensions import db, migrate
=======
from .conf_database import db, migrate
from .conf_swagger import api, build_swagger
from .conf_cors import build_cors
from .core import register_module
from .app_module import app_module
>>>>>>> 9bacca8 (fix: alterando declaration de post pessoa)

def create_app(config_object="src.config.Config"):
    app = Flask(__name__)
    app.config.from_object(config_object)

    db.init_app(app)
    migrate.init_app(app, db)
<<<<<<< HEAD

    from .app_module import app_module
    from .core import register_module
    register_module(app, app_module)
=======
    build_cors(app)
    build_swagger(app)
    
    register_module(api, app_module)
>>>>>>> 9bacca8 (fix: alterando declaration de post pessoa)
            
    return app