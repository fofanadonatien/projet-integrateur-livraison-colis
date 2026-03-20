import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AlgoResult } from '../../services/planification.service';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-planification-control', 
  standalone: true,
  imports: [FormsModule, CommonModule],
  templateUrl: './planification-control.html',
  styleUrl: './planification-control.css'
})
export class PlanificationControlComponent { 
  // --- ENTRÉES (Signaux) ---
  public resultStandard = input<AlgoResult | null>(null);
  public resultGreedy = input<AlgoResult | null>(null);

  // --- SORTIES (Événements) ---
  public generateEvent = output<number>();
  public runGrid = output<{vehicles: number}>();
  public runGreedy = output<{vehicles: number}>();

  // --- ÉTAT DU FORMULAIRE ---
  public nbPoints = 50;
  public nbVehicles = 3;

  // --- MÉTHODES APPELÉES PAR LE HTML ---
  protected onGenerate() {
    this.generateEvent.emit(this.nbPoints);
  }

  protected onRunGrid() {
    this.runGrid.emit({ vehicles: this.nbVehicles });
  }

  protected onRunGreedy() {
    this.runGreedy.emit({ vehicles: this.nbVehicles });
  }
}