# /backend/app.py (Esquema general)
from flask import Flask, request, jsonify
from flask_cors import CORS
from models import db, Tecnico, Pabellon, Historico
# Importar el algoritmo de Backtracking de la asignación (ej: desde un archivo solver.py)
# from solver import generar_horario 

def create_app():
    app = Flask(__name__)
    # Usaremos SQLite para empezar, almacenado en 'instance/db.sqlite'
    app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///instance/db.sqlite'
    app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
    
    CORS(app) # Habilitar CORS para que el frontend (puerto 8000) pueda hablar con el backend (puerto 5000)
    
    db.init_app(app)
    
    with app.app_context():
        db.create_all() # Crea las tablas si no existen

    # --- RUTAS DE CONSULTA Y GESTIÓN (CRUD) ---
    
    @app.route('/api/tecnicos', methods=['GET'])
    def get_tecnicos():
        # Consulta los técnicos y sus últimas asignaciones para el frontend
        tecnicos = Tecnico.query.all()
        return jsonify([{
            'rut': t.Rut,
            'nombre': t.Nombre,
            'habilitado': t.Habilitado,
            'ultima_asignacion': t.UltimaAsignacion.isoformat() if t.UltimaAsignacion else None
        } for t in tecnicos])

    # @app.route('/api/tecnicos', methods=['POST'])
    # def crear_tecnico():
    #     # Lógica para crear un nuevo técnico
    #     pass

    # @app.route('/api/historico', methods=['GET'])
    # def get_historico():
    #     # Permite consultar los logs
    #     logs = Historico.query.order_by(Historico.FechaAsignacion.desc()).limit(100).all()
    #     # ... retornar los logs
    #     pass

    # --- RUTA DE ASIGNACIÓN (EL ALGORITMO) ---
    
    @app.route('/api/generar', methods=['POST'])
    def generar_planificacion():
        data = request.json
        
        # 1. Obtener técnicos habilitados y sus datos de Round-Robin (UltimaAsignacion)
        tecnicos_activos = Tecnico.query.filter_by(Habilitado=True).order_by(Tecnico.UltimaAsignacion).all()
        
        # 2. Re-implementar la lógica de Backtracking (la que estaba en JS) en Python
        #    Usando 'UltimaAsignacion' para el orden inicial.
        #    horario = generar_horario(data['pabellones'], data['statuses'], tecnicos_activos)
        
        # 3. Si tiene éxito:
        #    Guardar cada asignación en dbHistorico (LOGS)
        #    Actualizar la columna 'UltimaAsignacion' de los Tecnicos en dbTecnicos
        
        return jsonify({'message': 'Horario generado y guardado en historial.'}) # o retornar el horario

    return app

if __name__ == '__main__':
    app = create_app()
    app.run(debug=True)