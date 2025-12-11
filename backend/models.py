# /backend/models.py
from flask_sqlalchemy import SQLAlchemy
from datetime import datetime

db = SQLAlchemy()

# Tabla 1: Técnicos
class Tecnico(db.Model):
    __tablename__ = 'dbTecnicos'
    Rut = db.Column(db.String, primary_key=True)
    Nombre = db.Column(db.String, nullable=False)
    Apellido = db.Column(db.String, nullable=False)
    Habilitado = db.Column(db.Boolean, default=True)
    Especialidad = db.Column(db.String, nullable=False) # Ej: Cardiología, Neurología, etc.
    # Importante para la equidad (Round-Robin): La fecha de su última asignación.
    UltimaAsignacion = db.Column(db.DateTime, default=datetime(2000, 1, 1))

# Tabla 2: Pabellones
class Pabellon(db.Model):
    __tablename__ = 'dbPabellones'
    Identificador = db.Column(db.String, primary_key=True)
    Nombre = db.Column(db.String, nullable=False)
    Habilitado = db.Column(db.Boolean, default=True)
    # Campo opcional para priorizar pabellones (ej: UCI vs Pabellón Básico)
    Prioridad = db.Column(db.Integer, default=1) 

# Tabla 3: Histórico de Asignaciones (LOGS)
class Historico(db.Model):
    __tablename__ = 'dbHistorico'
    Id = db.Column(db.Integer, primary_key=True)
    
    # Claves Foráneas (FK)
    RutTecnico = db.Column(db.String, db.ForeignKey('dbTecnicos.Rut'), nullable=False)
    IdPabellon = db.Column(db.String, db.ForeignKey('dbPabellones.Identificador'), nullable=False)
    
    # Datos de la asignación
    FechaAsignacion = db.Column(db.DateTime, default=datetime.utcnow)
    DiaSemana = db.Column(db.String(10), nullable=False) # Lunes, Martes, etc.
    Estado = db.Column(db.String(50)) # Éxito, Fallo, Manual, etc.
    
    # Relaciones (opcionales para consultas)
    tecnico = db.relationship('Tecnico', backref='asignaciones')
    pabellon = db.relationship('Pabellon', backref='revisiones')